import type { ParecerPreliminarDto } from '@uniplus/shared-data/selecao';

import { instantePorExtenso } from '../situacao-do-envio';

export interface ParecerNaTela {
  /** A API não identifica o parecer: a etapa e a data da conclusão o distinguem. */
  readonly chave: string;
  readonly etapa: string;
  readonly concluidoEm: string;
  readonly motivo: string;
  readonly texto: string | null;
}

export function pareceresNaTela(
  pareceres: readonly ParecerPreliminarDto[],
): readonly ParecerNaTela[] {
  return pareceres.map(({ etapaNome, concluidaEm, motivo, texto }) => ({
    chave: `${etapaNome} ${concluidaEm}`,
    etapa: etapaNome,
    concluidoEm: instantePorExtenso(concluidaEm),
    motivo: motivo.descricao,
    texto: texto ?? null,
  }));
}

/** O anúncio não leva o motivo nem o texto, que podem revelar dado sensível. */
export function avisoDoParecer(
  antes: readonly ParecerNaTela[],
  depois: readonly ParecerNaTela[],
): string {
  const conteudo = (pareceres: readonly ParecerNaTela[]): string => JSON.stringify(pareceres);
  return conteudo(antes) === conteudo(depois) ? '' : 'O parecer preliminar foi atualizado.';
}
