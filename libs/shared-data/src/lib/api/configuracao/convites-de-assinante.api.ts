import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type ConviteDeAssinanteDto = components['schemas']['ConviteDeAssinanteDto'];

/**
 * O convite de aceite do papel de assinante, aberto pela própria pessoa com a conta dela. A
 * referência segue sempre no corpo, para não entrar no endereço dos pedidos.
 */
@Injectable({ providedIn: 'root' })
export class ConvitesDeAssinanteApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  /** POST `…/convites-de-assinante/consulta` — o `ETag` é a revisão que o aceite confirma. */
  consultar(referencia: string): Observable<ApiResult<ConviteDeAssinanteDto>> {
    return this.http.post<ApiResult<ConviteDeAssinanteDto>>(this.url('consulta'), { referencia });
  }

  /** POST `…/convites-de-assinante/aceite` */
  aceitar(referencia: string, eTag: string): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(
      this.url('aceite'),
      { referencia },
      { headers: { 'If-Match': eTag } },
    );
  }

  private url(operacao: 'consulta' | 'aceite'): string {
    return `${this.basePath}/api/configuracao/convites-de-assinante/${operacao}`;
  }
}
