import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { withVendorMime, type ApiResult } from '@uniplus/shared-core/http';
import type {
  CadastroAssumidoDto,
  CadastrosAtribuidosDto,
  LocalDaBancaDeAvaliacao,
  PedidoDeAtribuicaoDeCadastrosDto,
} from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import { SELECAO_BASE_PATH } from './tokens';

@Injectable({ providedIn: 'root' })
export class CadastrosDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** POST sem corpo; o `contexto` leva a chave de idempotência do envio. */
  assumir(
    local: LocalDaBancaDeAvaliacao,
    avaliacaoId: string,
    contexto: HttpContext,
  ): Observable<ApiResult<CadastroAssumidoDto>> {
    const rota = ['avaliacoes', avaliacaoId, 'assuncao'];
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, ...rota);
    return this.http.post<ApiResult<CadastroAssumidoDto>>(url, null, {
      context: withVendorMime('cadastro-assumido', 1, contexto),
    });
  }

  /** Atribui ou redistribui; grava todos os cadastros do pedido ou nenhum. */
  atribuir(
    local: LocalDaBancaDeAvaliacao,
    pedido: PedidoDeAtribuicaoDeCadastrosDto,
    contexto: HttpContext,
  ): Observable<ApiResult<CadastrosAtribuidosDto>> {
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, 'atribuicoes');
    return this.http.post<ApiResult<CadastrosAtribuidosDto>>(url, pedido, {
      context: withVendorMime('cadastros-atribuidos', 1, contexto),
    });
  }
}
