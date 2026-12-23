import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  withVendorMime,
  type ApiResult,
} from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import type {
  MarcacoesGravadasDto,
  PedidoDeGravacaoDasMarcacoesDto,
} from './marcacoes-da-conferencia.contrato';
import { SELECAO_BASE_PATH } from './tokens';

export interface GravacaoNoCadastro {
  readonly avaliacaoId: string;
  /** A versão do cadastro que a pessoa estava vendo. */
  readonly etag: string;
  readonly pedido: PedidoDeGravacaoDasMarcacoesDto;
}

/** A marcação parcial da lista de conferência, nas bancas de análise e de pré-análise. */
@Injectable({ providedIn: 'root' })
export class MarcacoesDaConferenciaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** Sem chave de idempotência: repetir o que já está gravado não grava de novo. */
  gravar(
    local: LocalDaBancaDeAvaliacao,
    { avaliacaoId, etag, pedido }: GravacaoNoCadastro,
  ): Observable<ApiResult<MarcacoesGravadasDto>> {
    const rota = ['avaliacoes', avaliacaoId, 'marcacoes'];
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, ...rota);
    return this.http.patch<ApiResult<MarcacoesGravadasDto>>(url, pedido, {
      context: withVendorMime(
        'marcacoes-da-conferencia',
        1,
        comRecusaDePermissaoTratadaNaChamada(),
      ),
      headers: new HttpHeaders({ 'If-Match': etag }),
    });
  }
}
