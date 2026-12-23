// Tipos escritos à mão enquanto a API não publica as rotas no contrato OpenAPI; quando o cliente
// gerado as trouxer, estes tipos passam a vir de `./schema`.

import type { RespostaDaConferencia } from './cadastro-aberto.contrato';

export const ResultadoDoDocumentoCodigo = {
  ACEITO: 'ACEITO',
  NAO_ACEITO: 'NAO_ACEITO',
} as const;
export type ResultadoDoDocumento =
  (typeof ResultadoDoDocumentoCodigo)[keyof typeof ResultadoDoDocumentoCodigo];

export type ResultadoDaAnalise = 'DEFERIDA' | 'INDEFERIDA';

export interface ItemDoParecerDto {
  readonly itemId: string;
  readonly resultado: ResultadoDoDocumento;
  /** Nulo no documento aceito. */
  readonly motivoId: string | null;
  /** Nulo no documento aceito. */
  readonly texto: string | null;
  readonly itensDoEdital: readonly string[];
}

export interface MarcacaoDoParecerDto {
  readonly chave: string;
  readonly resposta: RespostaDaConferencia;
}

export interface PedidoDeParecerDto {
  /** Preenchido, com o texto do aceite, só quando todos os documentos são aceitos. */
  readonly motivoFavoravelId: string | null;
  readonly textoDoAceite: string | null;
  readonly itens: readonly ItemDoParecerDto[];
  readonly marcacoes: readonly MarcacaoDoParecerDto[];
  /** A versão das marcações gravadas que a pessoa estava vendo; ausente quando não há gravação. */
  readonly versaoDasMarcacoes?: string;
}

export interface ParecerRegistradoDto {
  readonly avaliacaoId: string;
  readonly parecerId: string;
  readonly numero: number;
  readonly registradoEm: string;
  readonly situacao: 'CONCLUIDA';
}

export interface PedidoDeDevolucaoDto {
  /** De 1 a 500 caracteres. */
  readonly justificativa: string;
}

export interface DevolucaoRegistradaDto {
  readonly avaliacaoId: string;
  readonly devolucaoId: string;
  readonly devolvidaEm: string;
  readonly situacao: 'EM_ANALISE';
}

export interface ImpedimentoDto {
  readonly codigo: string;
  readonly mensagem: string;
  readonly itemId?: string;
}

/** Na leitura, o motivo e o texto vêm omitidos no documento aceito. */
export interface ItemDoParecerRegistradoDto {
  readonly itemId: string;
  readonly resultado: ResultadoDoDocumento;
  readonly motivoId?: string;
  readonly texto?: string;
  readonly itensDoEdital: readonly string[];
}

export interface ParecerVigenteDto {
  readonly parecerId: string;
  readonly numero: number;
  readonly resultado: ResultadoDaAnalise;
  readonly motivoFavoravelId?: string;
  readonly textoDoAceite?: string;
  readonly itens: readonly ItemDoParecerRegistradoDto[];
  readonly marcacoes: readonly MarcacaoDoParecerDto[];
  readonly registradoEm: string;
  /** Só vem para quem conduz a banca. */
  readonly registradoPor?: { readonly designacaoId: string; readonly nome?: string };
}

export interface UltimaDevolucaoDto {
  readonly devolucaoId: string;
  readonly justificativa: string;
  readonly devolvidaEm: string;
}
