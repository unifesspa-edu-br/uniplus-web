export interface RazaoDaIndisponibilidade<T> {
  readonly ativa: () => boolean;
  readonly valor: T;
}

/** O valor da primeira razão ativa, na ordem em que foram declaradas; nulo se nenhuma está ativa. */
export function primeiroMotivoAtivo<T>(razoes: readonly RazaoDaIndisponibilidade<T>[]): T | null {
  return razoes.find((razao) => razao.ativa())?.valor ?? null;
}
