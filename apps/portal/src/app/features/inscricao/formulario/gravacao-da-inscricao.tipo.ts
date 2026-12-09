import { TEXTOS_DO_CONFLITO } from './recusas-da-inscricao';
import { InscricaoDto, InscricaoRequest } from '@uniplus/shared-data/selecao';
import { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import { Observable } from 'rxjs';
import { ApiResult } from '@uniplus/shared-core/http';

/**
 * O que a gravação lê dos formulários no clique: a emissão das mudanças só chega no ciclo seguinte. A
 * simulação junta as respostas de todos eles; `concluirTodas` devolve quantas pendências há.
 */
export interface FormularioParaGravar {
  simulacao(): SimulacaoDoFormulario;
  termosAceitosPorFormulario(): ReadonlyMap<string, readonly string[]>;
  concluirTodas(): number;
}

export type Operacao = 'salvando' | 'enviando';

type Chamada<T> = (
  processoId: string,
  request: InscricaoRequest,
  eTag: string,
) => Observable<ApiResult<T>>;
export type FormularioParaConflito = Pick<
  FormularioParaGravar,
  'simulacao' | 'termosAceitosPorFormulario'
>;
export interface ConfiguracaoDaGravacao<T> {
  readonly formulario: FormularioParaGravar;
  readonly operacao: Operacao;
  readonly chamada: Chamada<T>;
  readonly concluir: (dado: T) => void;
  readonly aposConcluir?: () => void;
}
export type CausaDoConflito = keyof typeof TEXTOS_DO_CONFLITO;

/** A inscrição lida que a escrita grava, e o processo a que ela pertence. */
export interface InscricaoAGravar {
  readonly processoId: string;
  readonly inscricao: InscricaoDto;
}

/** A recusa sem campo para apontar: o título diz o que aconteceu e o texto, o que fazer. */
export interface RecusaGeral {
  readonly orientacaoGerada?: boolean;
  readonly titulo: string;
  readonly texto: string;
}

export const TITULO_DA_RECUSA = 'A inscrição não foi gravada';
export const ANUNCIO_DA_RECUSA_GERAL = `${TITULO_DA_RECUSA}. Leia a mensagem de recusa e tente de novo.`;
export const TITULO_DA_GRAVACAO_INCERTA = 'Não conseguimos confirmar a gravação';
export const ORIENTACAO_DA_GRAVACAO_INCERTA = 'Confira as respostas e tente de novo.';

export interface TentativaDeGravacao {
  readonly operacao: Operacao;
  readonly eTag: string;
  readonly correcao: boolean;
  readonly numeroDoComprovante: number | null;
}

export interface SituacaoRelida {
  readonly inscricao: InscricaoDto | null;
  readonly numeroDoComprovante: number | null;
  readonly aceitaEnvio: boolean;
}
