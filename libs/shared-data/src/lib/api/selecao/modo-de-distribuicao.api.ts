import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { LocalDaBanca } from './composicao-das-bancas.contrato';
import type {
  ModoDeDistribuicaoDaAnaliseDto,
  PedidoDoModoDeDistribuicao,
} from './modo-de-distribuicao.contrato';
import { rotaDaBanca } from './rota-da-banca';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

const SUBCAMINHO = 'forma-de-encaminhamento';

/**
 * Cliente do modo de distribuição de uma análise; a lista da fase se lê por `analisesComBancasRequest`.
 * A revisão lida vem no `ETag`; mudar
 * o modo a devolve em `If-Match`, sem chave de idempotência: repetir o mesmo pedido não muda nada.
 */
@Injectable({ providedIn: 'root' })
export class ModoDeDistribuicaoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /** GET `…/bancas/{bancaId}/forma-de-encaminhamento` — o modo, com o histórico. */
  obter(
    analise: LocalDaBanca,
    contexto?: HttpContext,
  ): Observable<ApiResult<ModoDeDistribuicaoDaAnaliseDto>> {
    return this.http.get<ApiResult<ModoDeDistribuicaoDaAnaliseDto>>(
      rotaDaBanca(this.rotas, analise, SUBCAMINHO),
      { context: withVendorMime(SUBCAMINHO, 1, contexto) },
    );
  }

  /** PUT `…/bancas/{bancaId}/forma-de-encaminhamento` — define o modo sobre a revisão lida. */
  definir(
    analise: LocalDaBanca,
    pedido: PedidoDoModoDeDistribuicao,
    revisao: string,
    contexto?: HttpContext,
  ): Observable<ApiResult<ModoDeDistribuicaoDaAnaliseDto>> {
    return this.http.put<ApiResult<ModoDeDistribuicaoDaAnaliseDto>>(
      rotaDaBanca(this.rotas, analise, SUBCAMINHO),
      pedido,
      {
        context: withVendorMime(SUBCAMINHO, 1, contexto),
        headers: new HttpHeaders({ 'If-Match': revisao }),
      },
    );
  }
}
