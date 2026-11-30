import { ProblemDetails, STATUS_HTTP } from '@uniplus/shared-core/http';
import type {
  DefinirFormularioRequest,
  DefinirItensDoFormularioRequest,
  DefinirTermosDoFormularioRequest,
} from '@uniplus/shared-data/selecao';
import type {
  AplicacaoDeModeloDto,
  IniciarEnvioDoDocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';

/** Recusa nomeada por `ProblemDetails`, para o chamador exibir e decidir o retry. */
export interface FalhaOperacao {
  readonly ok: false;
  readonly problem: ProblemDetails;
}

export type ResultadoCriacao =
  | { readonly ok: true; readonly processoSeletivoId: string }
  | FalhaOperacao;

/** As gravações de configuração respondem 204: não há corpo a devolver. */
export type ResultadoGravacao = { readonly ok: true } | FalhaOperacao;

export type CorpoEnviado =
  | DefinirFormularioRequest
  | DefinirItensDoFormularioRequest
  | DefinirTermosDoFormularioRequest;

/**
 * O resultado da gravação de um formulário, com a informação de o cabeçalho dele estar no servidor:
 * aceito agora, ou já gravado antes. Numa recusa dos itens ou dos termos, é o que diz que o formulário
 * já existe, mesmo que o processo não possa ser relido.
 */
export type ResultadoDaGravacaoDoFormulario = ResultadoGravacao & {
  readonly cabecalhoAceito: boolean;
  readonly corpoEnviado?: CorpoEnviado;
};

/**
 * `inconclusiva` diz se a recusa deixou em aberto o comando ter sido executado (rede ou 5xx).
 * Quem chama não pode dar o recurso como ausente do servidor só porque a resposta não chegou.
 */
export type ResultadoGravacaoComInconclusiva =
  | { readonly ok: true }
  | (FalhaOperacao & { readonly inconclusiva: boolean });

export type ResultadoGravacaoCascata = ResultadoGravacaoComInconclusiva;

export type ResultadoIniciacao =
  | { readonly ok: true; readonly iniciacao: IniciarEnvioDoDocumentoAPublicarDto }
  | FalhaOperacao;

export type ResultadoAplicacaoDeModelo =
  | { readonly ok: true; readonly relato: AplicacaoDeModeloDto }
  | (FalhaOperacao & { readonly inconclusiva: boolean });

/** Resultado bruto de `GravacaoDoProcesso`, do qual os `Resultado*` acima são subconjuntos. */
export type ResultadoDaGravacao<T> =
  | { readonly ok: true; readonly dados: T }
  | (FalhaOperacao & { readonly inconclusiva: boolean });

/**
 * Resposta que chegou depois de o editor passar a outro cadastro. Não descreve uma recusa do
 * servidor, por isso não vira mensagem para o operador nem mexe nas chaves do cadastro atual.
 */
export const SUPERADO: ProblemDetails = {
  type: 'about:blank',
  title: 'Operação abandonada ao trocar de processo.',
  status: STATUS_HTTP.CONFLITO,
  code: 'uniplus.client.operacao_superada',
  traceId: '',
};

export const GRAVACAO_SEM_RESPOSTA: ProblemDetails = {
  type: 'about:blank',
  title: 'Há uma gravação aguardando resposta.',
  status: STATUS_HTTP.CONFLITO,
  code: 'uniplus.client.gravacao_sem_resposta',
  traceId: '',
};
