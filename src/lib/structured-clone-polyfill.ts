import { deserialize, serialize } from "@ungap/structured-clone";

/** Install the missing browser global without replacing a native implementation. */
export function installStructuredClone(): void {
  if (typeof globalThis.structuredClone === "function") return;
  globalThis.structuredClone = ((value: unknown) =>
    deserialize(serialize(value))) as typeof globalThis.structuredClone;
}
