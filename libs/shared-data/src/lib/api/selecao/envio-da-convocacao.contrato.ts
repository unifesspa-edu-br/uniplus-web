import type { ComprovanteDaInscricaoDto } from './inscricoes.contrato';
import type { components } from './schema';

type Schemas = components['schemas'];

/*
 * Tipos escritos à mão enquanto a especificação da API não traz o envio da convocação, com os nomes que
 * os gerados terão. Quando ela trouxer, este arquivo sai e cada nome passa a vir do esquema.
 */

/** O que a API confirma de um envio aceito. */
export interface ReciboDaConvocacaoDto {
  readonly convocacaoId: string;
  readonly formularioCodigo: string;
  readonly numeroInscricao: string;
  /** Conta os envios deste formulário nesta convocação, a partir de 1. */
  readonly numeroDoComprovante: number;
  readonly instante: string;
}

/** O que o resumo do formulário passa a dizer do envio. */
export interface EnvioNoResumoDoFormulario {
  /** Desta convocação; nulo se ela nunca enviou o formulário. */
  readonly numeroDoUltimoComprovante: number | null;
  /** Há arquivo acrescentado ou retirado depois do último envio. */
  readonly alteracaoNaoEnviada: boolean;
}

/**
 * Quantos itens do formulário a análise pediu de volta, sem dizer quais. Ausentes enquanto a API não
 * publica a contagem.
 */
export interface ReenvioNoResumoDoFormulario {
  /** Todos os pedidos, inclusive os já atendidos e os de prazo encerrado. */
  readonly itensComPedidoDeReenvio?: number;
  /** Só os que a pessoa ainda pode e precisa reenviar. */
  readonly itensAReenviar?: number;
}

export type FormularioDaConvocacaoResumoDto = Schemas['FormularioDaConvocacaoResumoDto'] &
  EnvioNoResumoDoFormulario &
  ReenvioNoResumoDoFormulario;

/** O envio do formulário entre os envios dele nesta convocação. */
export interface InscricaoNoComprovanteDaConvocacaoDto {
  readonly inscricaoId: string;
  readonly numero: number;
  readonly total: number;
  readonly vale: boolean;
  readonly numeroAnterior?: number | null;
  readonly numeroSeguinte?: number | null;
  readonly envio: Schemas['EnvioDoComprovanteDto'];
}

export interface ConvocacaoNoComprovanteDto {
  readonly convocacaoId: string;
  readonly faseChave: string;
  readonly ofertaCursoId: string;
  readonly nomeDoCurso: string;
  readonly modalidadeCodigo: string;
  readonly modalidadeNome: string;
}

export interface ComprovanteDaConvocacaoDto {
  readonly candidato: Schemas['CandidatoDoComprovanteDto'];
  readonly inscricao: InscricaoNoComprovanteDaConvocacaoDto;
  readonly processo: Schemas['ProcessoNoComprovanteDto'];
  readonly convocacao: ConvocacaoNoComprovanteDto;
  readonly formulario: ComprovanteDaInscricaoDto['formulario'];
}
