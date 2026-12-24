/** Keep the input draft untouched while typing; validate only on commit. */
export function newProjectBpm(draft: string): number {
  const value = Number(draft);
  if (!draft.trim() || !Number.isFinite(value)) return 120;
  return Math.max(40, Math.min(220, Math.round(value)));
}
