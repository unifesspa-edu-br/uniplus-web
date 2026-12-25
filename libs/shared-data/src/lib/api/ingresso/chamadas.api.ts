import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { ComAvisosSobreAsBancas } from './avisos-sobre-as-bancas.contrato';
import { rotaDasChamadas, type FaseDeChamadas } from './chamadas.request';
import type { components } from './schema';
import { INGRESSO_BASE_PATH } from './tokens';

export type PedidoDeProrrogacao = components['schemas']['ProrrogarChamadaRequest'];
export type ChamadaProrrogadaDto = components['schemas']['ChamadaProrrogadaDto'];
/** O ato de convocação que sai junto com a chamada. O tipo do ato vem do edital. */
export interface AtoDaChamadaDoPedido {
  readonly numero: string | null;
  readonly dataDoAto: string;
  readonly assinante: string;
  readonly documentoPrincipalId: string;
  readonly anexos?: readonly { readonly documentoId: string; readonly nome: string }[];
}

export type PedidoDeChamada = components['schemas']['PublicarChamadaRequest'] & {
  readonly ato: AtoDaChamadaDoPedido;
};
export type ChamadaPublicadaDto = components['schemas']['ChamadaPublicadaDto'] &
  ComAvisosSobreAsBancas;

/** Comandos sobre as chamadas publicadas. Todos levam no contexto a chave de idempotência. */
@Injectable({ providedIn: 'root' })
export class ChamadasApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(INGRESSO_BASE_PATH);

  /**
   * POST `…/chamadas` — publica a chamada com a lista proposta. Quem monta a lista é a API: o pedido só
   * leva o resumo da que foi conferida. A chamada publicada não se edita. A recusa de permissão fica
   * em quem chama: a frase da API diz qual falta.
   */
  publicar(
    fase: FaseDeChamadas,
    pedido: PedidoDeChamada,
    contexto: HttpContext,
  ): Observable<ApiResult<ChamadaPublicadaDto>> {
    return this.http.post<ApiResult<ChamadaPublicadaDto>>(
      rotaDasChamadas(this.basePath, fase),
      pedido,
      { context: withVendorMime('chamada', 1, contexto) },
    );
  }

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
