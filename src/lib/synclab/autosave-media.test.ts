import { afterEach, expect, it, vi } from "vitest";
import { clearVideoSession, loadVideoSession } from "./autosave-media";

afterEach(() => vi.unstubAllGlobals());

it("removes the video sampler recovery copy without deleting other saved media", async () => {
  const items = new Map<string, unknown>([
    ["video-sampler", { name: "Temporary video" }],
    ["url:project-audio", "saved song audio"],
    ["library-video", "saved library video"],
  ]);
  const request = (operation: () => unknown) => {
    const req = { result: undefined as unknown, onsuccess: () => {} };
    queueMicrotask(() => {
      req.result = operation();
      req.onsuccess();
    });
    return req;
  };
  vi.stubGlobal("indexedDB", {
    open: () =>
      request(() => ({
        transaction: () => ({
          objectStore: () => ({
            delete: (key: string) => request(() => items.delete(key)),
            get: (key: string) => request(() => items.get(key)),
          }),
        }),
      })),
  });

  await clearVideoSession();
  expect(await loadVideoSession()).toBeUndefined();
  expect(items.get("url:project-audio")).toBe("saved song audio");
  expect(items.get("library-video")).toBe("saved library video");
});
