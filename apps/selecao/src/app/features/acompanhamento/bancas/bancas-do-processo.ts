import type { LocalDaBanca } from '@uniplus/shared-data/selecao';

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
