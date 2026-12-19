import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import {
  SituacaoDoParecerNaApuracaoCodigo,
  SugestaoNaApuracaoCodigo,
  VocabulariosDaApuracaoApi,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';

export const sugestoesDaApuracao = [
  { codigo: SugestaoNaApuracaoCodigo.DEFERIR, rotulo: 'Sugere deferir' },
  { codigo: SugestaoNaApuracaoCodigo.NAO_DEFERIR, rotulo: 'Não sugere deferir' },
  { codigo: SugestaoNaApuracaoCodigo.SEM_SUGESTAO, rotulo: 'Sem sugestão' },
];
export const situacoesDoParecerNaApuracao = [
  { codigo: SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER, rotulo: 'Sem parecer' },
  { codigo: SituacaoDoParecerNaApuracaoCodigo.COM_PARECER, rotulo: 'Com parecer' },
];

export function proverVocabulariosDaApuracao() {
  return {
    provide: VocabulariosDaApuracaoApi,
    useValue: {
      listarSugestoes: () => of(apiOk(sugestoesDaApuracao, 200, new HttpHeaders())),
      listarSituacoesDoParecer: () =>
        of(apiOk(situacoesDoParecerNaApuracao, 200, new HttpHeaders())),
    },
  };
}
