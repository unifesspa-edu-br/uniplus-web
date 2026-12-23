import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import { rotaDasChamadas, type FaseDeChamadas } from './chamadas.request';
import type { components } from './schema';
import { INGRESSO_BASE_PATH } from './tokens';

export type PedidoDeProrrogacao = components['schemas']['ProrrogarChamadaRequest'];
export type ChamadaProrrogadaDto = components['schemas']['ChamadaProrrogadaDto'];

/** Comandos sobre as chamadas publicadas. Todos levam no contexto a chave de idempotência. */
@Injectable({ providedIn: 'root' })
export class ChamadasApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(INGRESSO_BASE_PATH);

  /** POST `…/prorrogacoes` — adia o fim do envio de uma chamada publicada. */
  prorrogar(
    rota: FaseDeChamadas & { readonly chamadaId: string },
    pedido: PedidoDeProrrogacao,
    contexto: HttpContext,
  ): Observable<ApiResult<ChamadaProrrogadaDto>> {
    const chamada = encodeURIComponent(rota.chamadaId);
    return this.http.post<ApiResult<ChamadaProrrogadaDto>>(
      `${rotaDasChamadas(this.basePath, rota)}/${chamada}/prorrogacoes`,
      pedido,
      { context: withVendorMime('prorrogacao-da-chamada', 1, contexto) },
    );
  }
}
