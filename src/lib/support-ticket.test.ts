import { beforeEach, describe, expect, it, vi } from "vitest";
import { supportTicketSchema } from "./support-ticket";
import { storeSupportTicket } from "./support-ticket.server";

const notify = vi.hoisted(() => vi.fn());
vi.mock("@lovable.dev/email-js", () => ({ notifyOwner: notify }));
const input = () =>
  supportTicketSchema.parse({
    id: "75f3c97d-41f1-4495-a36b-fba6ec10ca22",
    kind: "support",
    name: "Test visitor",
    email: "visitor@example.com",
    category: "General",
    subject: "Need help",
    description: "A new support request",
  });
const insert = vi.fn();
const read = vi.fn();
const client = {
  from: () => ({ insert, select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: read }) }) }) }),
} as unknown as Parameters<typeof storeSupportTicket>[0];
beforeEach(() => {
  vi.clearAllMocks();
  read.mockResolvedValue({ data: null, error: null });
  insert.mockResolvedValue({ error: null });
  notify.mockResolvedValue({ sent: true, id: "sent" });
});
describe("support owner alerts", () => {
  it("stores a caller-owned ticket then emails only the owner with a stable event key", async () => {
    const data = input();
    expect(await storeSupportTicket(client, "caller", data)).toEqual({ error: null });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "caller", id: data.id }),
    );
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: "New SYNCLAB support or contact message",
        replyTo: "visitor@example.com",
      }),
      expect.objectContaining({ idempotencyKey: `synclab-support-${data.id}` }),
    );
    expect(insert.mock.invocationCallOrder[0]).toBeLessThan(notify.mock.invocationCallOrder[0]!);
  });
  it("does not notify when storage fails", async () => {
    insert.mockResolvedValue({ error: { message: "denied" } });
    expect((await storeSupportTicket(client, "caller", input())).error).not.toBeNull();
    expect(notify).not.toHaveBeenCalled();
  });
  it("sends new problem reports through the same owner alert without exposing diagnostics or attachment links", async () => {
    await storeSupportTicket(client, "caller", {
      ...input(),
      kind: "problem",
      diagnostics: { private: "not-for-email" },
    });
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ subject: "New SYNCLAB problem report" }),
      expect.any(Object),
    );
    expect(notify.mock.calls[0]?.[0].text).not.toContain("not-for-email");
  });
  it("keeps successful submissions even when email is refused", async () => {
    notify.mockResolvedValue({ sent: false, reason: "rate_limited", message: "Limit reached" });
    expect(await storeSupportTicket(client, "caller", input())).toEqual({ error: null });
  });
  it("recognises repeated stored submissions without sending again", async () => {
    read.mockResolvedValue({ data: { id: input().id }, error: null });
    expect(await storeSupportTicket(client, "caller", input())).toEqual({ error: null });
    expect(insert).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
  it("stores honeypot submissions but does not email them", async () => {
    await storeSupportTicket(client, "caller", { ...input(), trap: "bot" });
    expect(insert).toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
  it("rejects another sender's attachments and invalid email", async () => {
    const data = {
      ...input(),
      attachments: [
        { path: "someone/another/file.png", name: "file", type: "image/png", size: 10 },
      ],
    };
    expect((await storeSupportTicket(client, "caller", data)).error).not.toBeNull();
    expect(insert).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(supportTicketSchema.safeParse({ ...input(), email: "invalid" }).success).toBe(false);
  });
});
