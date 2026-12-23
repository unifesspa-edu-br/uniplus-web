import { HttpClient, HttpHeaders, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { withVendorMime, type ApiResult } from '@uniplus/shared-core/http';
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

/** O ato sobre o cadastro e o nome do tipo de conteúdo da resposta dele. */
interface AtoDaPreAnalise {
  readonly rota: string;
  readonly resposta: string;
}

const PEDIDO: AtoDaPreAnalise = {
  rota: 'pedidos-de-reenvio',
  resposta: 'pedido-de-reenvio-registrado',
};
const CONCLUSAO: AtoDaPreAnalise = { rota: 'conclusoes', resposta: 'conclusao-da-pre-analise' };
const REABERTURA: AtoDaPreAnalise = { rota: 'reaberturas', resposta: 'reabertura-da-pre-analise' };

/** Os atos da banca de pré-análise. O `contexto` leva a chave de idempotência do envio. */
@Injectable({ providedIn: 'root' })
export class PreAnaliseDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  pedirReenvio(
    comando: ComandoDaPreAnalise<PedidoDeReenvioDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<PedidoDeReenvioRegistradoDto>> {
    return this.enviar(comando, PEDIDO, contexto);
  }

  concluir(
    comando: ComandoDaPreAnalise<ConclusaoDaPreAnaliseDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<PreAnaliseConcluidaDto>> {
    return this.enviar(comando, CONCLUSAO, contexto);
  }

  reabrir(
    comando: ComandoDaPreAnalise<Record<string, never>>,
    contexto: HttpContext,
  ): Observable<ApiResult<PreAnaliseReabertaDto>> {
    return this.enviar(comando, REABERTURA, contexto);
  }

  private enviar<T, R>(
    { local, avaliacaoId, etag, pedido }: ComandoDaPreAnalise<T>,
    { rota, resposta }: AtoDaPreAnalise,
    contexto: HttpContext,
  ): Observable<ApiResult<R>> {
    const partes = ['avaliacoes', avaliacaoId, rota];
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, ...partes);
    return this.http.post<ApiResult<R>>(url, pedido, {
      context: withVendorMime(resposta, 1, contexto),
      headers: new HttpHeaders({ 'If-Match': etag }),
    });
  }
}
