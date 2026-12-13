import { z } from "zod";
import {
  DROPBOX_CALLBACK,
  DROPBOX_SCOPES,
  dropboxOrigin,
  isDropboxAudio,
  mapDropboxEntries,
  type DropboxListing,
} from "./model";
import { seal, unseal, randomState, stateHash } from "./crypto.server";
const Tokens = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_at: z.number(),
});
type Tokens = z.infer<typeof Tokens>;
const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
function credentials() {
  const key = process.env["DROPBOX_APP_KEY"];
  const secret = process.env["DROPBOX_APP_SECRET"];
  if (!key || !secret) throw new Error("Dropbox application setup is needed.");
  return { key, secret };
}
async function save(userId: string, tokens: Tokens) {
  const { error } = await (await db()).from("dropbox_connections").upsert({
    user_id: userId,
    token_ciphertext: seal(JSON.stringify(tokens), userId),
    reconnect_required: false,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Could not save the Dropbox connection.");
}
async function tokenRequest(params: URLSearchParams): Promise<Response> {
  const { key, secret } = credentials();
  params.set("client_id", key);
  params.set("client_secret", secret);
  return fetch("https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    body: params,
    signal: AbortSignal.timeout(20000),
  });
}
export async function startDropbox(userId: string, origin: string) {
  const home = dropboxOrigin(origin);
  const state = randomState();
  const verifier = randomState();
  const redirect = home + DROPBOX_CALLBACK;
  const admin = await db();
  const cleanup = await admin
    .from("dropbox_oauth_requests")
    .delete()
    .lt("expires_at", new Date().toISOString());
  if (cleanup.error) throw new Error("Could not prepare Dropbox connection.");
  const { error } = await admin.from("dropbox_oauth_requests").insert({
    state_hash: stateHash(state),
    user_id: userId,
    verifier_ciphertext: seal(verifier, userId),
    redirect_uri: redirect,
    expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  });
  if (error) throw new Error("Could not start Dropbox connection.");
  const url = new URL("https://www.dropbox.com/oauth2/authorize");
  url.search = new URLSearchParams({
    client_id: credentials().key,
    response_type: "code",
    redirect_uri: redirect,
    state,
    code_challenge: Buffer.from(stateHash(verifier), "hex").toString("base64url"),
    code_challenge_method: "S256",
    token_access_type: "offline",
    scope: DROPBOX_SCOPES.join(" "),
  }).toString();
  return { authorizationUrl: url.toString() };
}
export async function finishDropbox(
  state: string,
  code: string | null,
  callbackOrigin: string,
): Promise<boolean> {
  if (!/^[\w-]{40,128}$/.test(state)) return false;
  // DELETE RETURNING consumes the request atomically: replay cannot attach an account.
  const { data, error } = await (
    await db()
  )
    .from("dropbox_oauth_requests")
    .delete()
    .eq("state_hash", stateHash(state))
    .gt("expires_at", new Date().toISOString())
    .eq("redirect_uri", dropboxOrigin(callbackOrigin) + DROPBOX_CALLBACK)
    .select("user_id, verifier_ciphertext, redirect_uri")
    .maybeSingle();
  if (error || !data || !code) return false;
  const res = await tokenRequest(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: data.redirect_uri,
      code_verifier: unseal(data.verifier_ciphertext, data.user_id),
    }),
  );
  if (!res.ok) {
    console.error("Dropbox approval exchange failed", res.status);
    return false;
  }
  const raw = z
    .object({ access_token: z.string(), refresh_token: z.string(), expires_in: z.number() })
    .parse(await res.json());
  await save(data.user_id, {
    access_token: raw.access_token,
    refresh_token: raw.refresh_token,
    expires_at: Date.now() + raw.expires_in * 1000,
  });
  return true;
}
export async function connectionStatus(userId: string) {
  const { data, error } = await (
    await db()
  )
    .from("dropbox_connections")
    .select("reconnect_required")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not check Dropbox connection.");
  return {
    connected: !!data && !data.reconnect_required,
    reconnectRequired: data?.reconnect_required ?? false,
  };
}
async function reconnect(userId: string) {
  const { error } = await (
    await db()
  )
    .from("dropbox_connections")
    .update({ reconnect_required: true })
    .eq("user_id", userId);
  if (error) throw new Error("Could not update Dropbox connection.");
}
export async function accessToken(userId: string): Promise<string | null> {
  const { data, error } = await (
    await db()
  )
    .from("dropbox_connections")
    .select("token_ciphertext, reconnect_required")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not read Dropbox connection.");
  if (!data || data.reconnect_required) return null;
  const tokens = Tokens.parse(JSON.parse(unseal(data.token_ciphertext, userId)));
  if (tokens.expires_at > Date.now() + 60000) return tokens.access_token;
  const res = await tokenRequest(
    new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token }),
  );
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (body.error === "invalid_grant") {
      await reconnect(userId);
      return null;
    }
    console.error("Dropbox token renewal failed", res.status);
    throw new Error("Dropbox could not renew access. Try again later.");
  }
  const raw = z
    .object({ access_token: z.string(), expires_in: z.number() })
    .parse(await res.json());
  await save(userId, {
    ...tokens,
    access_token: raw.access_token,
    expires_at: Date.now() + raw.expires_in * 1000,
  });
  return raw.access_token;
}
export async function listDropbox(
  userId: string,
  path: string,
  cursor?: string,
): Promise<DropboxListing> {
  const token = await accessToken(userId);
  if (!token)
    return { ...(await connectionStatus(userId)), entries: [], cursor: null, error: null };
  const res = await fetch(
    "https://api.dropboxapi.com/2/files/" + (cursor ? "list_folder/continue" : "list_folder"),
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cursor ? { cursor } : { path, limit: 100, recursive: false }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (res.status === 401) {
    await reconnect(userId);
    return { connected: false, reconnectRequired: true, entries: [], cursor: null, error: null };
  }
  if (!res.ok) {
    console.error("Dropbox folder listing failed", res.status);
    return {
      connected: true,
      reconnectRequired: false,
      entries: [],
      cursor: null,
      error:
        res.status === 403
          ? "Dropbox has not granted permission to browse files. Check the application permissions, then reconnect."
          : "Dropbox could not open this folder. Try again.",
    };
  }
  const raw = z
    .object({ entries: z.array(z.unknown()), cursor: z.string(), has_more: z.boolean() })
    .parse(await res.json());
  return {
    connected: true,
    reconnectRequired: false,
    entries: mapDropboxEntries(raw.entries),
    cursor: raw.has_more ? raw.cursor : null,
    error: null,
  };
}
export async function disconnectDropbox(userId: string) {
  const token = await accessToken(userId);
  if (token) {
    const res = await fetch("https://api.dropboxapi.com/2/auth/token/revoke", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok && res.status !== 401) throw new Error("Dropbox could not disconnect. Try again.");
  }
  const { error } = await (await db()).from("dropbox_connections").delete().eq("user_id", userId);
  if (error) throw new Error("Could not remove Dropbox connection.");
  const pending = await (await db()).from("dropbox_oauth_requests").delete().eq("user_id", userId);
  if (pending.error) throw new Error("Could not clear pending Dropbox connections.");
  return { ok: true };
}
export async function downloadDropbox(userId: string, id: string): Promise<Response> {
  const token = await accessToken(userId);
  if (!token)
    return Response.json({ error: "Connect or reconnect Dropbox first." }, { status: 409 });
  const res = await fetch("https://content.dropboxapi.com/2/files/download", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Dropbox-API-Arg": JSON.stringify({ path: id }) },
    signal: AbortSignal.timeout(30000),
  });
  if (res.status === 401) await reconnect(userId);
  if (!res.ok) {
    console.error("Dropbox audio download failed", res.status);
    return Response.json(
      {
        error:
          res.status === 401
            ? "Reconnect Dropbox to import this file."
            : "Dropbox could not download this file.",
      },
      { status: res.status },
    );
  }
  const metadata = z
    .object({ name: z.string() })
    .safeParse(JSON.parse(res.headers.get("Dropbox-API-Result") ?? "{}"));
  if (!metadata.success || !isDropboxAudio(metadata.data.name)) {
    await res.body?.cancel();
    return Response.json({ error: "Choose an audio file from Dropbox." }, { status: 400 });
  }
  return new Response(res.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
