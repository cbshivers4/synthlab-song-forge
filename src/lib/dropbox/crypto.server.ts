import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
function key(): Buffer {
  const secret = process.env["DROPBOX_TOKEN_ENCRYPTION_SECRET"];
  if (!secret) throw new Error("Dropbox secure storage is not configured.");
  return createHash("sha256").update(secret).digest();
}
export const stateHash = (state: string) => createHash("sha256").update(state).digest("hex");
export const randomState = () => randomBytes(32).toString("base64url");
export function seal(value: string, owner: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(owner));
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}
export function unseal(value: string, owner: string): string {
  const data = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAAD(Buffer.from(owner));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString("utf8");
}
