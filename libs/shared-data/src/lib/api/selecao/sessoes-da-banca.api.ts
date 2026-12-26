import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  withVendorMime,
  type ApiResult,
} from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import type { LinksDaSessaoDto } from './sessoes-da-banca.contrato';
import { SELECAO_BASE_PATH } from './tokens';

/** O que a agenda das sessões pede fora das listas. */
@Injectable({ providedIn: 'root' })
export class SessoesDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** Os endereços das salas de uma sessão; o servidor registra cada pedido como um acesso. */
  links(local: LocalDaBancaDeAvaliacao, sessaoId: string): Observable<ApiResult<LinksDaSessaoDto>> {
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, 'sessoes', sessaoId, 'links');
    return this.http.get<ApiResult<LinksDaSessaoDto>>(url, {
      context: withVendorMime(
        'links-da-sessao-da-banca',
        1,
        comRecusaDePermissaoTratadaNaChamada(),
      ),
    });
  }
}
