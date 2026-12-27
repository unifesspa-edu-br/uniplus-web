import type { DecisaoContestadaDto, DecisaoContestavelDto } from '@uniplus/shared-data/selecao';

export function decisao(tipoDeDecisao: string): DecisaoContestadaDto {
  return {
    tipoFaseOrigemId: '01a30000-0000-7000-8000-000000000010',
    etapaProcessoId: null,
    tipoDeDecisao,
    alvo: null,
    chamadaId: null,
  };
}

function contestavel(tipoDeDecisao: string, descricao: string): DecisaoContestavelDto {
  return {
    decisao: decisao(tipoDeDecisao),
    descricao,
    lugar: 'Resultado Final',
    contestada: false,
  };
}

export const CLASSIFICACAO = contestavel('CLASSIFICACAO', 'Classificação');
export const NOTA = contestavel('NOTA', 'Nota da etapa');
