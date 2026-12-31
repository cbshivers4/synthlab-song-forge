import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  subscribe: vi.fn(),
  removeChannel: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: () => {
      const channel = { on: () => channel, subscribe: mocks.subscribe };
      return channel;
    },
    from: () => ({ insert: mocks.insert }),
    removeChannel: mocks.removeChannel,
  },
}));

import { LiveSong } from "./live-song";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockResolvedValue({ error: null });
  mocks.subscribe.mockImplementation((callback: (status: string) => void) => {
    callback("SUBSCRIBED");
  });
});

describe("live track focus", () => {
  it("announces the selected track on join and when it changes", async () => {
    const live = new LiveSong(
      "song-1",
      { userId: "user-1", name: "Ada", email: "ada@example.com" },
      { onOp: vi.fn() },
    );
    live.setFocus("track-1");
    await live.start();
    await vi.waitFor(() =>
      expect(mocks.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "hello",
          payload: expect.objectContaining({ trackId: "track-1" }),
        }),
      ),
    );

    mocks.insert.mockClear();
    live.setFocus("track-2");
    await vi.waitFor(() =>
      expect(mocks.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "presence",
          payload: expect.objectContaining({ trackId: "track-2" }),
        }),
      ),
    );
    live.stop();
  });
});
