export type EntityId = string | number;

/** Compare business identifiers without coercing them through Number(). */
export const sameId = (
  a: EntityId | null | undefined,
  b: EntityId | null | undefined,
) => a != null && b != null && String(a) === String(b);
