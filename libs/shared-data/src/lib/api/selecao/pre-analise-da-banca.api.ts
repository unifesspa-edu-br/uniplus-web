import { HttpClient, HttpHeaders, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import type {
  ConclusaoDaPreAnaliseDto,
  PedidoDeReenvioDto,
  PedidoDeReenvioRegistradoDto,
  PreAnaliseConcluidaDto,
  PreAnaliseReabertaDto,
} from './pre-analise-da-banca.contrato';
import { SELECAO_BASE_PATH } from './tokens';

/** Um comando sobre um cadastro, com a versão que a pessoa estava vendo ao montá-lo. */
export interface ComandoDaPreAnalise<T> {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly etag: string;
  readonly pedido: T;
}

/** Os atos da banca de pré-análise. O `contexto` leva a chave de idempotência do envio. */
@Injectable({ providedIn: 'root' })
export class PreAnaliseDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  pedirReenvio(
    comando: ComandoDaPreAnalise<PedidoDeReenvioDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<PedidoDeReenvioRegistradoDto>> {
    return this.enviar(comando, 'pedidos-de-reenvio', contexto);
  }

  concluir(
    comando: ComandoDaPreAnalise<ConclusaoDaPreAnaliseDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<PreAnaliseConcluidaDto>> {
    return this.enviar(comando, 'conclusoes', contexto);
  }

  reabrir(
    comando: ComandoDaPreAnalise<Record<string, never>>,
    contexto: HttpContext,
  ): Observable<ApiResult<PreAnaliseReabertaDto>> {
    return this.enviar(comando, 'reaberturas', contexto);
  }

  private enviar<T, R>(
    { local, avaliacaoId, etag, pedido }: ComandoDaPreAnalise<T>,
    rota: string,
    contexto: HttpContext,
  ): Observable<ApiResult<R>> {
    const partes = ['avaliacoes', avaliacaoId, rota];
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, ...partes);
    return this.http.post<ApiResult<R>>(url, pedido, {
      context: contexto,
      headers: new HttpHeaders({ 'If-Match': etag }),
    });
  }
}
