export interface RazaoDaIndisponibilidade {
  readonly ativa: () => boolean;
  readonly valor: string | null | (() => string | null);
}

function lerValor(razao: RazaoDaIndisponibilidade): string | null {
  return typeof razao.valor === 'function' ? razao.valor() : razao.valor;
}

/** O valor da primeira razão ativa, na ordem em que foram declaradas; nulo se nenhuma está ativa. */
export function primeiroMotivoAtivo(razoes: readonly RazaoDaIndisponibilidade[]): string | null {
  const razao = razoes.find((item) => item.ativa());
  return razao ? lerValor(razao) : null;
}
