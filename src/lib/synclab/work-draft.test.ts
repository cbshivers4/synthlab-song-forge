import { describe, expect, it } from "vitest";
import {
  DRAFT_WINDOW_MS,
  blobUrlsIn,
  resumableDraft,
  shouldClearWorkDraft,
  swapBlobUrls,
} from "./work-draft";

const NOW = 1_800_000_000_000;
const project = {
  name: "Night Drive",
  bpm: 128,
  key: "A Minor",
  timeSig: "4/4",
  template: "",
  openedAt: NOW,
};
const draft = (over: Record<string, unknown> = {}) => ({
  project,
  panel: "pads",
  trackId: "t-2",
  userId: "me",
  at: NOW - 60_000,
  session: '{"tracks":[]}',
  ...over,
});

describe("restoring everything you did after the app was closed", () => {
  it("offers the work back, on the screen and channel that were open", () => {
    expect(resumableDraft(draft(), NOW, "me")).toEqual({
      project,
      panel: "pads",
      trackId: "t-2",
      userId: "me",
      at: NOW - 60_000,
    });
  });

  it("offers a song that was never saved to the account", () => {
    expect(resumableDraft(draft(), NOW, "me")?.project.id).toBeUndefined();
  });

  it("never offers one account's work to another account", () => {
    expect(resumableDraft(draft(), NOW, "someone-else")).toBeNull();
  });

  it("stops offering it after a week, and ignores a broken copy", () => {
    expect(resumableDraft(draft({ at: NOW - DRAFT_WINDOW_MS - 1 }), NOW, "me")).toBeNull();
    expect(resumableDraft(draft({ session: "" }), NOW, "me")).toBeNull();
    expect(resumableDraft(draft({ project: null }), NOW, "me")).toBeNull();
    expect(resumableDraft(null, NOW, "me")).toBeNull();
  });

  it("keeps the recovery copy when Restore closes the dialog, and discards it only on No", () => {
    expect(shouldClearWorkDraft(true, true)).toBe(false);
    expect(shouldClearWorkDraft(true, false)).toBe(true);
    expect(shouldClearWorkDraft(false, false)).toBe(false);
  });

  it("finds every recording in the song once and points it at the recovered sound", () => {
    const json = JSON.stringify({
      a: { url: "blob:https://app/1" },
      b: [{ sampleUrl: "blob:https://app/2" }, { url: "blob:https://app/1" }],
      c: "https://cdn/x.wav",
    });
    expect(blobUrlsIn(json)).toEqual(["blob:https://app/1", "blob:https://app/2"]);
    const back = JSON.parse(
      swapBlobUrls(json, new Map([["blob:https://app/1", "blob:https://app/9"]])),
    );
    expect(back.a.url).toBe("blob:https://app/9");
    expect(back.b[1].url).toBe("blob:https://app/9");
    // a sound that could not be kept is left empty rather than pointing at a dead link
    expect(back.b[0].sampleUrl).toBe("");
    expect(back.c).toBe("https://cdn/x.wav");
  });
});
