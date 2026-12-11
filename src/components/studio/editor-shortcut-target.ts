/** Non-focusable grids leave keyboard events on body; use the last pointer target only then. */
export function isEditorShortcutTarget(
  targetInEditor: boolean,
  targetIsBody: boolean,
  lastPointerInEditor: boolean,
): boolean {
  return targetInEditor || (targetIsBody && lastPointerInEditor);
}
