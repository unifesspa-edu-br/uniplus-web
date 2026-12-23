import type { ApiResult, RespostaDoComando } from '@uniplus/shared-core/http';
import type {
  DocumentoAPublicarDto,
  IniciarEnvioDoDocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';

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
}
