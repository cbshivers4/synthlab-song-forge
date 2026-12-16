import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let values: Map<string, string>;
let target: EventTarget;
beforeEach(() => {
  vi.resetModules();
  values = new Map();
  target = new EventTarget();
  vi.stubGlobal("window", {
    gtag: vi.fn(),
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  });
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("location", { hostname: "synclabsapp.com" });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => values.set(k, v),
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("h=synclabsapp.com\nloc=DE\n")),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("regional advertising consent", () => {
  it("keeps advertising off before an answer in a consent region", async () => {
    const consent = await import("./consent");
    expect(await consent.needsAnswer(["analytics", "advertising"])).toBe(true);
    expect(await consent.canTrack("advertising")).toBe(false);
  });
  it("analytics acceptance does not grant advertising; withdrawal blocks it", async () => {
    const consent = await import("./consent");
    consent.saveChoices({ analytics: "granted", advertising: "denied" });
    expect(await consent.canTrack("analytics")).toBe(true);
    expect(await consent.canTrack("advertising")).toBe(false);
    consent.saveChoices({ advertising: "granted" });
    expect(await consent.canTrack("advertising")).toBe(true);
    consent.saveChoices({ advertising: "denied" });
    expect(await consent.canTrack("advertising")).toBe(false);
  });
  it("permits ordinary ads outside consent regions, unless refused", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("h=synclabsapp.com\nloc=US\n")),
    );
    const consent = await import("./consent");
    expect(await consent.needsAnswer(["analytics", "advertising"])).toBe(false);
    expect(await consent.canTrack("advertising")).toBe(true);
    consent.saveChoices({ advertising: "denied" });
    expect(await consent.canTrack("advertising")).toBe(false);
  });
  it("failed or mismatched regional lookup never permits tracking", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("h=proxy.example\nloc=US\n")),
    );
    const consent = await import("./consent");
    expect(await consent.canTrack("advertising")).toBe(false);
  });
  it("global privacy control overrides a saved acceptance", async () => {
    const consent = await import("./consent");
    consent.saveChoices({ advertising: "granted" });
    vi.stubGlobal("navigator", { globalPrivacyControl: true });
    expect(await consent.canTrack("advertising")).toBe(false);
    expect(await consent.needsAnswer(["advertising"])).toBe(false);
  });
  it("records the notice and retains a withdrawal alongside acceptance", async () => {
    const { saveNoticeChoices } = await import("./consent-notice");
    saveNoticeChoices("granted", "granted");
    saveNoticeChoices("granted", "denied");
    const records = JSON.parse(values.get("synclab-consent-evidence") ?? "[]");
    expect(records.map((r: { advertising: string }) => r.advertising)).toEqual([
      "granted",
      "denied",
    ]);
    expect(records[0].recipients.advertising).toBe("Google Ads");
    expect(records[0].version).toBe("2026-12-16");
  });
  it("a withdrawal while a region lookup is pending wins", async () => {
    let resolve!: (r: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((r) => {
            resolve = r;
          }),
      ),
    );
    const consent = await import("./consent");
    const pending = consent.canTrack("advertising");
    consent.saveChoices({ advertising: "denied" });
    resolve(new Response("h=synclabsapp.com\nloc=US\n"));
    expect(await pending).toBe(false);
  });
});
