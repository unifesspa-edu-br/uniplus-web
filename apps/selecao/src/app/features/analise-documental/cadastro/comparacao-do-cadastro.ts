/** Compara os dados recebidos da API, respeitando a ordem das listas. */
export function mesmosDados(antes: unknown, depois: unknown): boolean {
  if (Object.is(antes, depois)) return true;
  if (!antes || !depois || typeof antes !== 'object' || typeof depois !== 'object') return false;
  if (Array.isArray(antes) !== Array.isArray(depois)) return false;
  const chaves = Object.keys(antes);
  if (chaves.length !== Object.keys(depois).length) return false;
  const anterior = antes as Record<string, unknown>;
  const novo = depois as Record<string, unknown>;
  return chaves.every(
    (chave) => Object.hasOwn(novo, chave) && mesmosDados(anterior[chave], novo[chave]),
  );
}
