import { HttpHeaders, type HttpClient, type HttpContext } from '@angular/common/http';
import type { Observable } from 'rxjs';
import { withVendorMime, type ApiResult } from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';

/** Um comando sobre um cadastro, com a versão que a pessoa estava vendo ao montá-lo. */
export interface ComandoSobreOCadastro<T> {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly etag: string;
  readonly pedido: T;
}

/** A rota do comando dentro do cadastro e o nome do tipo de conteúdo da resposta dele. */
export interface DestinoDoComando {
  /** Um segmento por posição: cada um é codificado no endereço. */
  readonly rota: readonly string[];
  readonly resposta: string;
}

interface ClienteDaApi {
  readonly http: HttpClient;
  readonly basePath: string;
}

/** POST com a versão vista em `If-Match`; o `contexto` leva a chave de idempotência do envio. */
export function enviarComandoSobreOCadastro<R>(
  { http, basePath }: ClienteDaApi,
  { local, avaliacaoId, etag, pedido }: ComandoSobreOCadastro<unknown>,
  { rota, resposta }: DestinoDoComando,
  contexto: HttpContext,
): Observable<ApiResult<R>> {
  const url = rotaDaBancaDeAvaliacao(basePath, local, 'avaliacoes', avaliacaoId, ...rota);
  return http.post<ApiResult<R>>(url, pedido, {
    context: withVendorMime(resposta, 1, contexto),
    headers: new HttpHeaders({ 'If-Match': etag }),
  });
}
