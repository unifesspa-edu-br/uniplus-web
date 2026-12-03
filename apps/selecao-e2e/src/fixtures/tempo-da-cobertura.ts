export async function medirCobertura<T>(rotulo: string, verificacao: () => Promise<T>): Promise<T> {
  const inicio = performance.now();
  try {
    return await verificacao();
  } finally {
    const { log } = console;
    log(`TEMPO_COBERTURA rotulo=${rotulo} ms=${Math.round(performance.now() - inicio)}`);
  }
}
