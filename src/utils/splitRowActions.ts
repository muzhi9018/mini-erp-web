export function splitRowActions<T>(
  actions: T[],
  visibleCount: number,
  overflowAt = 3,
) {
  if (actions.length <= overflowAt) return { visible: actions, more: [] };
  return {
    visible: actions.slice(0, visibleCount),
    more: actions.slice(visibleCount),
  };
}
