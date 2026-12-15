const guards = new Map<() => void, boolean>();

export function registerDraftGuard(discard: () => void, busy: boolean) {
  guards.set(discard, busy);
  return () => {
    guards.delete(discard);
  };
}
export const hasUnsavedDraft = () => guards.size > 0;
export const hasPendingDraft = () => [...guards.values()].some(Boolean);
export function discardDraftGuards() {
  for (const discard of [...guards.keys()]) discard();
}
