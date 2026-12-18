import { describe, expect, it } from "vitest";
import { runStartupChecks, type StartupProgress } from "./startup-scan";

describe("startup scan", () => {
  it("starts at zero and reaches 100 only after all checks finish", async () => {
    const updates: StartupProgress[] = [];
    let finish!: (value: string) => void;
    const pending = runStartupChecks(
      [
        { label: "Plugins", run: () => "Plugins ready" },
        {
          label: "Resources",
          run: () =>
            new Promise<string>((resolve) => {
              finish = resolve;
            }),
        },
      ],
      (progress) => updates.push(progress),
    );
    await Promise.resolve();
    expect(updates[0]?.percent).toBe(0);
    expect(updates.at(-1)?.percent).toBe(50);
    finish("Resources ready");
    await pending;
    expect(updates.at(-1)?.percent).toBe(100);
  });
  it("reports failed checks honestly and continues", async () => {
    const updates: StartupProgress[] = [];
    await runStartupChecks(
      [
        {
          label: "Audio",
          run: () => {
            throw new Error("Unsupported");
          },
        },
        { label: "Fonts", run: () => "Fonts ready" },
      ],
      (progress) => updates.push(progress),
    );
    expect(updates.at(-1)?.percent).toBe(100);
    expect(updates.at(-1)?.warnings).toEqual(["Audio — unavailable"]);
  });
  it("does not finish or report stale results after cancellation", async () => {
    let cancelled = false;
    const updates: StartupProgress[] = [];
    await runStartupChecks(
      [
        {
          label: "Plugins",
          run: () => {
            cancelled = true;
            return "Ready";
          },
        },
      ],
      (progress) => updates.push(progress),
      () => cancelled,
    );
    expect(updates.at(-1)?.percent).toBe(0);
  });
});
