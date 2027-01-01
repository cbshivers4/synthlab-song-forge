import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  single: vi.fn(),
  remove: vi.fn(),
  upload: vi.fn(),
  getUser: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: mocks.getUser },
    from: () => ({
      insert: mocks.insert,
      select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
      delete: () => ({ eq: () => ({ select: () => ({ single: mocks.single }) }) }),
    }),
    storage: { from: () => ({ remove: mocks.remove, upload: mocks.upload }) },
  },
}));
import { deleteSupportMessage, sendSupportReply } from "./support-messages";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "founder" } }, error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.single.mockResolvedValue({ data: { id: "ticket" }, error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.upload.mockResolvedValue({ error: null });
});
describe("founder message actions", () => {
  it("sends a trimmed reply with the authenticated author", async () => {
    await sendSupportReply("ticket", "  Thanks for your message.  ");
    expect(mocks.insert).toHaveBeenCalledWith({
      ticket_id: "ticket",
      author_id: "founder",
      body: "Thanks for your message.",
      audio_path: null,
      attachments: [],
    });
  });
  it("does not send an empty reply", async () => {
    await expect(sendSupportReply("ticket", "  ")).rejects.toThrow();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("does not report a rejected reply as sent", async () => {
    mocks.insert.mockResolvedValue({ error: new Error("denied") });
    await expect(sendSupportReply("ticket", "Hello")).rejects.toThrow("denied");
  });
  it("uploads reply files and stores their names on the reply", async () => {
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    await sendSupportReply("ticket", "", null, [file]);
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^founder\/replies\/ticket\/.+-1-notes\.txt$/),
      file,
      { contentType: "text/plain" },
    );
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        body: "Attached files",
        attachments: [expect.objectContaining({ name: "notes.txt", size: 5 })],
      }),
    );
  });
  it("removes uploaded reply files when the reply is rejected", async () => {
    mocks.insert.mockResolvedValue({ error: new Error("denied") });
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(sendSupportReply("ticket", "", null, [file])).rejects.toThrow("denied");
    expect(mocks.remove).toHaveBeenCalledWith([
      expect.stringMatching(/^founder\/replies\/ticket\/.+-1-notes\.txt$/),
    ]);
  });
  it("never deletes attachments when deleting the message is denied", async () => {
    mocks.single.mockResolvedValue({ data: null, error: new Error("denied") });
    await expect(
      deleteSupportMessage({ id: "ticket", user_id: "sender", attachments: [] }),
    ).rejects.toThrow("denied");
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("cleans only attachments belonging to the deleted message", async () => {
    await deleteSupportMessage({
      id: "ticket",
      user_id: "sender",
      attachments: [
        { path: "sender/ticket/photo.png", name: "photo", size: 5, type: "image/png" },
        { path: "sender/other/photo.png", name: "other", size: 5, type: "image/png" },
      ],
    });
    expect(mocks.remove).toHaveBeenCalledWith(["sender/ticket/photo.png"]);
  });
});
