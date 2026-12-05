import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeWithBrowser } from "./export-formats";

const capture = {
  left: new Float32Array([0, 0.25, -0.25, 0]),
  right: new Float32Array([0, 0.25, -0.25, 0]),
  sampleRate: 48_000,
};

function mockAudioContext() {
  const close = vi.fn().mockResolvedValue(undefined);
  const source = {
    buffer: null,
    onended: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
  };
  const destination = {
    stream: { getTracks: () => [] },
    disconnect: vi.fn(),
  };
  class Context {
    close = close;
    createBuffer() {
      return { copyToChannel: vi.fn() };
    }
    createBufferSource() {
      return source;
    }
    createMediaStreamDestination() {
      return destination;
    }
  }
  vi.stubGlobal("AudioContext", Context);
  return { close, source, destination };
}

type RecorderHandler = ((event: Event) => void) | null;
type DataHandler = ((event: { data: Blob }) => void) | null;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("browser audio export lifecycle", () => {
  it("returns the encoded audio and closes the context after a normal stop", async () => {
    const { close } = mockAudioContext();
    class Recorder {
      state = "inactive";
      ondataavailable: DataHandler = null;
      onstop: RecorderHandler = null;
      onerror: RecorderHandler = null;
      constructor(_stream: unknown, _options: unknown) {}
      start() {
        this.state = "recording";
        queueMicrotask(() => {
          this.ondataavailable?.({ data: new Blob(["encoded audio"]) });
          this.stop();
        });
      }
      stop() {
        this.state = "inactive";
        this.onstop?.(new Event("stop"));
      }
    }
    vi.stubGlobal("MediaRecorder", Recorder);

    const blob = await encodeWithBrowser(capture, "audio/ogg;codecs=opus", 192);

    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe("audio/ogg");
    expect(close).toHaveBeenCalledOnce();
  });

  it("rejects a recorder error and still closes the context", async () => {
    const { close } = mockAudioContext();
    class Recorder {
      state = "inactive";
      ondataavailable: DataHandler = null;
      onstop: RecorderHandler = null;
      onerror: RecorderHandler = null;
      constructor(_stream: unknown, _options: unknown) {}
      start() {
        this.state = "recording";
        queueMicrotask(() => {
          const event = Object.assign(new Event("error"), {
            error: new DOMException("Encoder failed"),
          });
          this.onerror?.(event);
        });
      }
      stop = vi.fn(() => {
        this.state = "inactive";
      });
    }
    vi.stubGlobal("MediaRecorder", Recorder);

    await expect(encodeWithBrowser(capture, "audio/ogg;codecs=opus", 192)).rejects.toThrow(
      "Encoder failed",
    );
    expect(close).toHaveBeenCalledOnce();
  });

  it("closes the context when recorder startup throws", async () => {
    const { close } = mockAudioContext();
    class Recorder {
      state = "inactive";
      ondataavailable: DataHandler = null;
      onstop: RecorderHandler = null;
      onerror: RecorderHandler = null;
      constructor(_stream: unknown, _options: unknown) {}
      start() {
        throw new Error("Recorder could not start");
      }
      stop() {}
    }
    vi.stubGlobal("MediaRecorder", Recorder);

    await expect(encodeWithBrowser(capture, "audio/ogg;codecs=opus", 192)).rejects.toThrow(
      "Recorder could not start",
    );
    expect(close).toHaveBeenCalledOnce();
  });
  it("rejects a silent recorder stall instead of hanging forever", async () => {
    vi.useFakeTimers();
    const { close } = mockAudioContext();
    class Recorder {
      state = "inactive";
      ondataavailable: DataHandler = null;
      onstop: RecorderHandler = null;
      onerror: RecorderHandler = null;
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
      }
    }
    vi.stubGlobal("MediaRecorder", Recorder);
    const result = encodeWithBrowser(capture, "audio/ogg", 192);
    const rejection = expect(result).rejects.toThrow("did not finish");
    await vi.advanceTimersByTimeAsync(15_001);
    await rejection;
    expect(close).toHaveBeenCalledOnce();
  });
});
