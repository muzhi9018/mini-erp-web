export function cleanInput(value?: string | null) {
  return value?.trim() || undefined;
}
