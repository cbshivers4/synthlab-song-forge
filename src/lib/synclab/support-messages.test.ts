import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  single: vi.fn(),
  remove: vi.fn(),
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
    storage: { from: () => ({ remove: mocks.remove }) },
  },
}));
import { deleteSupportMessage, sendSupportReply } from "./support-messages";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "founder" } }, error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.single.mockResolvedValue({ data: { id: "ticket" }, error: null });
  mocks.remove.mockResolvedValue({ error: null });
});
describe("founder message actions", () => {
  it("sends a trimmed reply with the authenticated author", async () => {
    await sendSupportReply("ticket", "  Thanks for your message.  ");
    expect(mocks.insert).toHaveBeenCalledWith({
      ticket_id: "ticket",
      author_id: "founder",
      body: "Thanks for your message.",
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
