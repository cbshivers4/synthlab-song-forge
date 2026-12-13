import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { seal, stateHash } from "./crypto.server";
interface MockQuery {
  select: () => MockQuery;
  delete: () => MockQuery;
  eq: (key: string, value: unknown) => MockQuery;
  gt: (key: string, value: unknown) => MockQuery;
  maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: null }>;
  upsert: (row: Record<string, unknown>) => Promise<{ error: null }>;
}
const fixtures = vi.hoisted(() => ({
  requests: new Map<string, Record<string, unknown>>(),
  connections: new Map<string, Record<string, unknown>>(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      let op = "select";
      const filters: Array<[string, string, unknown]> = [];
      const rows = table === "dropbox_oauth_requests" ? fixtures.requests : fixtures.connections;
      const query: MockQuery = {
        select: () => query,
        delete: () => {
          op = "delete";
          return query;
        },
        eq: (k: string, v: unknown) => {
          filters.push([k, "eq", v]);
          return query;
        },
        gt: (k: string, v: unknown) => {
          filters.push([k, "gt", v]);
          return query;
        },
        maybeSingle: async () => {
          for (const [key, row] of rows) {
            if (
              filters.every(([k, cmp, v]) =>
                cmp === "eq" ? row[k] === v : String(row[k]) > String(v),
              )
            ) {
              if (op === "delete") rows.delete(key);
              return { data: row, error: null };
            }
          }
          return { data: null, error: null };
        },
        upsert: async (row: Record<string, unknown>) => {
          fixtures.connections.set(String(row["user_id"]), row);
          return { error: null };
        },
      };
      return query;
    },
  },
}));
import { finishDropbox, accessToken, connectionStatus } from "./api.server";
describe("Dropbox approval and account isolation", () => {
  beforeEach(() => {
    fixtures.requests.clear();
    fixtures.connections.clear();
    vi.stubEnv("DROPBOX_TOKEN_ENCRYPTION_SECRET", "test-only-encryption-fixture");
    vi.stubEnv("DROPBOX_APP_KEY", "test-only-app");
    vi.stubEnv("DROPBOX_APP_SECRET", "test-only-secret");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const state = "a".repeat(43);
  const request = (
    expires: string,
    redirect = "https://synclabsapp.com/api/public/dropbox/callback",
  ) =>
    fixtures.requests.set(stateHash(state), {
      state_hash: stateHash(state),
      user_id: "user-A",
      verifier_ciphertext: seal("test-verifier", "user-A"),
      redirect_uri: redirect,
      expires_at: expires,
    });
  it("consumes approval once and saves only for the requesting user", async () => {
    request(new Date(Date.now() + 60000).toISOString());
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "test-only-access",
          refresh_token: "test-only-refresh",
          expires_in: 3600,
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(await finishDropbox(state, "test-code", "https://synclabsapp.com")).toBe(true);
    expect(fixtures.connections.has("user-A")).toBe(true);
    expect(fixtures.connections.has("user-B")).toBe(false);
    expect(await finishDropbox(state, "test-code", "https://synclabsapp.com")).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rejects expired requests and callbacks on another app host", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    request(new Date(Date.now() - 60000).toISOString());
    expect(await finishDropbox(state, "test-code", "https://synclabsapp.com")).toBe(false);
    request(new Date(Date.now() + 60000).toISOString());
    expect(await finishDropbox(state, "test-code", "https://www.synclabsapp.com")).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("never loads another user’s token", async () => {
    fixtures.connections.set("user-A", {
      user_id: "user-A",
      reconnect_required: false,
      token_ciphertext: seal(
        JSON.stringify({
          access_token: "test-only-access",
          refresh_token: "test-only-refresh",
          expires_at: Date.now() + 3600000,
        }),
        "user-A",
      ),
    });
    expect(await accessToken("user-A")).toBe("test-only-access");
    expect(await accessToken("user-B")).toBeNull();
    expect(await connectionStatus("user-B")).toEqual({
      connected: false,
      reconnectRequired: false,
    });
  });
});
