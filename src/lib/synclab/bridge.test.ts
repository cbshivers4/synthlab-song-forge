import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BRIDGE_PROTOCOL,
  BridgeClient,
  bridgeStatus,
  helloProtocol,
  protocolCompatible,
} from "./bridge";

/** Mock bridge: a WebSocket stand-in the test drives by hand. */
class MockSocket {
  static OPEN = 1;
  static last: MockSocket | null = null;
  readyState = 0;
  binaryType = "";
  sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor(public url: string) {
    MockSocket.last = this;
  }
  send(text: string) {
    this.sent.push(JSON.parse(text) as Record<string, unknown>);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  say(msg: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
}

const hello = (extra: Record<string, unknown> = {}) => ({
  t: "hello",
  name: "Mock Bridge",
  version: "1.0.0",
  formats: ["VST3", "AU"],
  audio: false,
  capabilities: ["scan"],
  ...extra,
});

const real = globalThis.WebSocket;
beforeEach(() => {
  (globalThis as { WebSocket: unknown }).WebSocket = MockSocket;
});
afterEach(() => {
  (globalThis as { WebSocket: unknown }).WebSocket = real;
});

async function connected() {
  const client = new BridgeClient();
  await client.connect("ws://127.0.0.1:9/?token=t");
  const socket = MockSocket.last!;
  return { client, socket };
}

describe("bridge version negotiation", () => {
  it("a hello without a version is protocol 1", () => {
    expect(helloProtocol({})).toEqual({ protocol: 1, min: 1 });
    expect(helloProtocol({ protocol: 3, minProtocol: 2 })).toEqual({ protocol: 3, min: 2 });
  });
  it("is compatible only when the studio's version is inside the bridge's range", () => {
    expect(protocolCompatible(1, 1, 1)).toBe(true);
    expect(protocolCompatible(3, 1, 2)).toBe(true);
    expect(protocolCompatible(3, 2, 1)).toBe(false);
    expect(protocolCompatible(1, 1, 2)).toBe(false);
  });
});

describe("bridge status", () => {
  it("not installed before connecting and after a failed connection", () => {
    const client = new BridgeClient();
    expect(bridgeStatus(client.snapshot)).toBe("not-installed");
    expect(bridgeStatus({ status: "error", incompatible: false, scanning: false })).toBe(
      "not-installed",
    );
  });
  it("starting while connecting and until the bridge says hello", async () => {
    const { client, socket } = await connected();
    expect(bridgeStatus(client.snapshot)).toBe("starting");
    socket.open();
    expect(bridgeStatus(client.snapshot)).toBe("starting");
    expect(socket.sent).toEqual([]);
  });
  it("scanning after a compatible hello, ready once the plugin list arrives", async () => {
    const { client, socket } = await connected();
    socket.open();
    socket.say(hello({ protocol: BRIDGE_PROTOCOL }));
    expect(socket.sent.map((m) => m["t"])).toEqual(["scan"]);
    expect(bridgeStatus(client.snapshot)).toBe("scanning");
    socket.say({
      t: "plugins",
      list: [
        { uid: "VST3:/a", name: "Good", format: "VST3", status: "ok" },
        { uid: "AU:/b", name: "Bad", format: "AU", status: "failed", error: "Crashed on load." },
        { uid: "x", name: "No format" },
      ],
    });
    expect(bridgeStatus(client.snapshot)).toBe("ready");
    expect(client.snapshot.plugins.map((p) => [p.name, p.format, p.status, p.error])).toEqual([
      ["Good", "VST3", "ok", undefined],
      ["Bad", "AU", "failed", "Crashed on load."],
    ]);
  });
  it("incompatible version: nothing is scanned, listed or opened", async () => {
    const { client, socket } = await connected();
    socket.open();
    socket.say(hello({ protocol: 3, minProtocol: 2, capabilities: ["scan", "host"] }));
    expect(bridgeStatus(client.snapshot)).toBe("incompatible");
    expect(socket.sent).toEqual([]);
    expect(client.scan()).toBe(false);
    expect(client.open("VST3:/a")).toBe(false);
    expect(client.snapshot.capabilities).toEqual([]);
    expect(client.snapshot.message).toMatch(/Update SYNCLAB/);
  });
  it("a scan-only bridge never opens a plugin", async () => {
    const { client, socket } = await connected();
    socket.open();
    socket.say(hello());
    expect(client.open("VST3:/a")).toBe(false);
    expect(socket.sent.some((m) => m["t"] === "open")).toBe(false);
    expect(client.snapshot.editors).toEqual({});
  });
  it("back to not installed when the bridge goes away", async () => {
    const { client, socket } = await connected();
    socket.open();
    socket.say(hello());
    socket.close();
    expect(bridgeStatus(client.snapshot)).toBe("not-installed");
    expect(client.snapshot.host).toBeUndefined();
  });
});
