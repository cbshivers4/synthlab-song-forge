import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ generate: vi.fn(), reserve: vi.fn(), refund: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateMusic: mocks.generate, GatewayError: class extends Error {} }));
vi.mock("./ai-quota", () => ({ reserveAiUse: mocks.reserve, refundAiUse: mocks.refund }));
import { generateStemAudio } from "./generate-stem.server";
const brief = { prompt: "Detroit techno", instrument: "Synth", bpm: 120, key: "C minor" };
beforeEach(() => { vi.clearAllMocks(); });
describe("Generate Stem daily allowance", () => {
  it("does not call the provider when the account has no allowance", async () => {
    mocks.reserve.mockResolvedValue({ ok: false, error: "Not available" });
    expect(await generateStemAudio(brief, {})).toEqual({ ok: false, error: "Not available" });
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("reserves one use before generation and makes no separation call", async () => {
    mocks.reserve.mockResolvedValue({ ok: true, id: "use", remaining: 24 });
    mocks.generate.mockImplementation(async () => {
      expect(mocks.reserve).toHaveBeenCalledWith({}, "genstem");
      return { arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
    });
    expect(await generateStemAudio(brief, {})).toEqual({ ok: true, mp3: "AQID", remaining: 24 });
    expect(mocks.generate).toHaveBeenCalledOnce();
    expect(mocks.refund).not.toHaveBeenCalled();
  });
  it("refunds its use after provider failure without automatically generating again", async () => {
    mocks.reserve.mockResolvedValue({ ok: true, id: "use", remaining: 24 });
    mocks.generate.mockRejectedValue(new Error("provider unavailable"));
    expect((await generateStemAudio(brief, {})).ok).toBe(false);
    expect(mocks.refund).toHaveBeenCalledWith({}, "use");
    expect(mocks.generate).toHaveBeenCalledOnce();
  });
});
