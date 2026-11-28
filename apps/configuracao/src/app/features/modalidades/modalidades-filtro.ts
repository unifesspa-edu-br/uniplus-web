import { ModalidadeDto } from '@uniplus/shared-data/configuracao';

/** O termo da busca sem espaços nas pontas e em minúsculas, como a comparação o espera. */
export function normalizarTermo(busca: string): string {
  return busca.trim().toLocaleLowerCase('pt-BR');
}

/** Busca por código, nome e descrição; `termo` já normalizado, vazio casa com todas. */
export function casaComOTermo(m: ModalidadeDto, termo: string): boolean {
  return (
    termo.length === 0 ||
    m.codigo.toLocaleLowerCase('pt-BR').includes(termo) ||
    m.nome.toLocaleLowerCase('pt-BR').includes(termo) ||
    (m.descricao ?? '').toLocaleLowerCase('pt-BR').includes(termo)
  );
}

/** `null` na natureza não filtra. */
export function casaComANatureza(m: ModalidadeDto, natureza: string | null): boolean {
  return natureza === null || m.naturezaLegal.codigo === natureza;
}

export function filtrarModalidades(
  lista: readonly ModalidadeDto[],
  busca: string,
  natureza: string | null,
): readonly ModalidadeDto[] {
  const termo = normalizarTermo(busca);
  return lista.filter((m) => casaComOTermo(m, termo) && casaComANatureza(m, natureza));
}

/** Quantas modalidades de cada natureza casam com a busca, sem olhar a natureza escolhida. */
export function contarPorNatureza(
  lista: readonly ModalidadeDto[],
  busca: string,
): ReadonlyMap<string, number> {
  const termo = normalizarTermo(busca);
  const contagem = new Map<string, number>();
  for (const m of lista) {
    if (!casaComOTermo(m, termo)) continue;
    const codigo = m.naturezaLegal.codigo;
    contagem.set(codigo, (contagem.get(codigo) ?? 0) + 1);
  }
  return contagem;
}
