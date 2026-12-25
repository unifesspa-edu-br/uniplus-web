import type { ApiResult, RecusaDoProblema, RespostaDoComando } from '@uniplus/shared-core/http';

import type {
  DocumentoAPublicarDto,
  IniciarEnvioDoDocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';

/** A recusa de quem pede por uma rota um documento que ela não alcança, ou que já saiu. */
export const CODIGO_DE_DOCUMENTO_INEXISTENTE =
  'uniplus.selecao.documento_a_publicar.nao_encontrado';

/** Por que o servidor não removeu o arquivo, como a tela o mostra junto dele. */
export type RecusaDaRemocao = Pick<RecusaDoProblema, 'codigo' | 'mensagem' | 'pagina'>;

/** Como está o arquivo no servidor depois de entregue. */
export type SituacaoDoEnvio = Pick<DocumentoAPublicarDto, 'id' | 'status' | 'mensagem'>;

export interface ArquivoDeclarado {
  readonly nomeArquivo: string;
  readonly tipoDeMidia: string;
}

/** Os pedidos à API de UM arquivo, com as suas chaves de idempotência. */
export interface PedidosDoArquivo {
  iniciar(
    arquivo: ArquivoDeclarado,
  ): Promise<RespostaDoComando<IniciarEnvioDoDocumentoAPublicarDto>>;
  confirmar(
    documentoAPublicarId: string,
    etag: string,
  ): Promise<RespostaDoComando<SituacaoDoEnvio>>;
}

/**
 * As rotas da API por onde os arquivos de uma lista são enviados e acompanhados. O mecanismo de
 * envio não as conhece: quem usa a lista as fornece, e o mesmo objeto vale enquanto o destino dos
 * arquivos não mudar.
 */
export interface RotasDoEnvio {
  /** Pedidos novos para um arquivo que entra na lista. */
  pedidosDe(arquivo: File): PedidosDoArquivo;
  consultarSituacao(ids: readonly string[]): Promise<ApiResult<readonly SituacaoDoEnvio[]>>;
  /** Só a rota que apaga o arquivo no servidor o declara; nas outras, ele só sai da lista. */
  remover?(documentoAPublicarId: string): Promise<ApiResult<void>>;
}
