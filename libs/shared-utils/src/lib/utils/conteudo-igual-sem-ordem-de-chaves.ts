function objetoSimples(valor: unknown): valor is Record<string, unknown> {
  if (valor === null || typeof valor !== 'object') return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function normalizar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (!objetoSimples(valor)) return valor;
  return Object.fromEntries(
    Object.entries(valor)
      .sort(([primeira], [segunda]) => (primeira < segunda ? -1 : primeira > segunda ? 1 : 0))
      .map(([chave, conteudo]) => [chave, normalizar(conteudo)]),
  );
}

export function conteudoIgualSemOrdemDeChaves(primeiro: unknown, segundo: unknown): boolean {
  return JSON.stringify(normalizar(primeiro)) === JSON.stringify(normalizar(segundo));
}
