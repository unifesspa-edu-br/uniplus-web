import {
  SituacaoDoParecerNaApuracaoCodigo,
  SugestaoNaApuracaoCodigo,
  type FiltroDaApuracao,
} from '@uniplus/shared-data/selecao';

export const FILTRO_PADRAO_DAS_DECISOES: FiltroDaApuracao = {
  sugestao: null,
  situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER,
  numeroDaInscricao: null,
};
export function filtroEhPadrao(filtro: FiltroDaApuracao): boolean {
  return (
    filtro.sugestao === null &&
    filtro.situacaoDoParecer === SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER &&
    filtro.numeroDaInscricao === null
  );
}

export const FILTRO_SO_SEM_SUGESTAO: FiltroDaApuracao = {
  sugestao: SugestaoNaApuracaoCodigo.SEM_SUGESTAO,
  situacaoDoParecer: null,
  numeroDaInscricao: null,
};
