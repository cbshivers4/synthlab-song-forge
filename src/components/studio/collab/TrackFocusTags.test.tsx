import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./use-live-song", () => ({
  useLiveSong: () => ({
    connected: true,
    peers: [
      {
        clientId: "ada-client",
        userId: "ada-user",
        name: "Ada",
        email: "ada@example.com",
        focusTrackId: "drums",
        joinedAt: 1,
        seenAt: Date.now(),
      },
      {
        clientId: "bea-client",
        userId: "bea-user",
        name: "Bea",
        email: "bea@example.com",
        focusTrackId: "bass",
        joinedAt: 2,
        seenAt: Date.now(),
      },
    ],
  }),
}));

import { TrackFocusTags } from "./TrackFocusTags";

describe("TrackFocusTags", () => {
  it("renders the collaborator name only on their selected track", () => {
    const drums = renderToString(createElement(TrackFocusTags, { trackId: "drums" }));
    expect(drums).toContain("Ada");
    expect(drums).toContain("Ada is working on this track");
    expect(drums).not.toContain("Bea");

    const bass = renderToString(createElement(TrackFocusTags, { trackId: "bass" }));
    expect(bass).toContain("Bea");
    expect(bass).not.toContain("Ada");
  });
});
