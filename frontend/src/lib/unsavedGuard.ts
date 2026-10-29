/** App-wide "there are unsaved edits" flag, used to confirm in-app navigation away from an editor. */
let dirty = false;

export const setDirty = (v: boolean) => {
  dirty = v;
};
export const isDirty = () => dirty;

/** Returns true when navigation may proceed. */
export function confirmLeave(message: string): boolean {
  if (!dirty) return true;
  const ok = window.confirm(message);
  if (ok) dirty = false;
  return ok;
}
