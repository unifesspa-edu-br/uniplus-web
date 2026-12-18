// Tipos provisórios até a API publicar o contrato; depois serão aliases de components['schemas'].
import type { LocalDaDecisao } from './decisoes-da-homologacao.contrato';

export type LocalDaApuracao = LocalDaDecisao;

export interface FiltroDaApuracao {
  readonly sugestao: 'todas' | 'deferir' | 'nao-deferir' | 'sem-sugestao';
  readonly situacaoDoParecer: 'todas' | 'sem-parecer' | 'com-parecer';
  readonly numeroDaInscricao: string | null;
}

interface CodigoERotulo {
  readonly codigo: string;
  readonly rotulo: string;
}

export interface CondicaoDto {
  readonly posicao: number;
  readonly tipo: string;
  readonly edicaoDoExame?: number | null;
  readonly situacao: CodigoERotulo;
  readonly evidencia?: {
    readonly forma: CodigoERotulo;
    readonly partesRecebidas: number | null;
    readonly totalDePartes: number | null;
  };
}

export interface AlternativaDto {
  readonly posicao: number;
  readonly condicoes: readonly CondicaoDto[];
}

export interface IdentificadorDaInscricaoDto {
  readonly inscricaoId: string;
  readonly numeroInscricao?: string;
}

export interface ItemDaApuracaoDto extends IdentificadorDaInscricaoDto {
  readonly sugestao?: CodigoERotulo;
  readonly alternativas?: readonly AlternativaDto[];
  readonly apuracaoRecusada?: CodigoERotulo;
  readonly parecerVigente?: {
    readonly resultado: 'DEFERIDA' | 'INDEFERIDA';
    readonly motivoId: string;
    readonly decididoEm: string;
  };
}

export const CABECALHO_DA_VERSAO_REGENTE = 'X-Versao-Regente-Id';
export const CABECALHO_DO_CICLO = 'X-Ciclo-Do-Item';
