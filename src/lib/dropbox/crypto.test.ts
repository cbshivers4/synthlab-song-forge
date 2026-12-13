import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { seal, unseal, stateHash } from "./crypto.server";
describe("private Dropbox credential storage", () => {
  beforeEach(() =>
    vi.stubEnv("DROPBOX_TOKEN_ENCRYPTION_SECRET", "test-only-encryption-fixture-not-a-real-secret"),
  );
  afterEach(() => vi.unstubAllEnvs());
  it("keeps tokens encrypted and bound to their own user", () => {
    const encrypted = seal("test-only-token", "user-A");
    expect(encrypted).not.toContain("test-only-token");
    expect(unseal(encrypted, "user-A")).toBe("test-only-token");
    expect(() => unseal(encrypted, "user-B")).toThrow();
  });
  it("detects tampering and uses a new nonce for every write", () => {
    const a = seal("test-only-token", "user-A"),
      b = seal("test-only-token", "user-A");
    expect(a).not.toBe(b);
    const broken = Buffer.from(a, "base64");
    broken[30] = (broken[30] ?? 0) ^ 1;
    expect(() => unseal(broken.toString("base64"), "user-A")).toThrow();
    expect(stateHash("state")).toHaveLength(64);
  });
});
