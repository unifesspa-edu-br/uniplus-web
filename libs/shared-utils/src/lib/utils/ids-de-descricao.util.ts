export function idsDeDescricao(...ids: readonly (string | null)[]): string | null {
  return ids.filter((id) => id !== null && id !== '').join(' ') || null;
}
