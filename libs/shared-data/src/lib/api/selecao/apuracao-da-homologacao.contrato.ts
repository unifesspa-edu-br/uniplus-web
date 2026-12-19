import type { LocalDaDecisao } from './decisoes-da-homologacao.contrato';
import type { components } from './schema';
import type { SugestaoNaApuracaoCodigo, SituacaoDoParecerNaApuracaoCodigo } from './schema';

export type LocalDaApuracao = LocalDaDecisao;
export type CondicaoDto = components['schemas']['CondicaoDaApuracaoDto'];
export type AlternativaDto = components['schemas']['AlternativaDaApuracaoDto'];
export type IdentificadorDaInscricaoDto = components['schemas']['IdentificadorDaInscricaoDto'];
export type ItemDaApuracaoDto = components['schemas']['ApuracaoDaInscricaoDto'];
export type ParecerVigenteDaApuracaoDto = components['schemas']['ParecerVigenteDaApuracaoDto'];
export type SugestaoNaApuracao = components['schemas']['SugestaoNaApuracao'];
export type SituacaoDoParecerNaApuracao = components['schemas']['SituacaoDoParecerNaApuracao'];

export interface FiltroDaApuracao {
  readonly sugestao: SugestaoNaApuracaoCodigo | null;
  readonly situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo | null;
  readonly numeroDaInscricao: string | null;
}

export const CABECALHO_DA_VERSAO_REGENTE = 'X-Versao-Regente-Id';
export const CABECALHO_DO_CICLO = 'X-Ciclo-Do-Item';
