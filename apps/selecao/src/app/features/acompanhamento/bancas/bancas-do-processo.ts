import type { AnaliseComBancasDoProcessoDto, LocalDaBanca } from '@uniplus/shared-data/selecao';

/** Uma banca que o processo publicado declara, com o lugar dela para consultar a composição. */
export interface BancaDoProcesso {
  readonly nome: string;
  /** Códigos das categorias de documento que a banca julga; vazio quando não há recorte. */
  readonly recorte: readonly string[];
  readonly local: LocalDaBanca;
}

export function tituloDaFase(nome: string): string {
  return `Fase ${nome}`;
}
export interface FaseComBancas {
  readonly faseId: string;
  readonly nome: string;
}

/** Cada fase em que a unidade cuida de alguma banca, na fase ou em etapa dela, uma vez. */
export function fasesComBancas(
  analises: readonly AnaliseComBancasDoProcessoDto[],
): readonly FaseComBancas[] {
  const nomes = new Map(analises.map(({ fase }) => [fase.id, fase.nome]));
  return [...nomes].map(([faseId, nome]) => ({ faseId, nome }));
}
