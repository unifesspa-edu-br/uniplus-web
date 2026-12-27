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
import type { ComandoSobreOCadastro } from './comando-sobre-o-cadastro';
import type { GravacaoDoRascunhoDto, RascunhoGravadoDto } from './rascunho-da-conferencia.contrato';
import { SELECAO_BASE_PATH } from './tokens';

/** O cadastro, a versão que a pessoa estava vendo e o que gravar; o local vai à parte. */
export type GravacaoNoCadastro = Omit<ComandoSobreOCadastro<GravacaoDoRascunhoDto>, 'local'>;

/** A gravação parcial do que a banca prepara no cadastro, na análise e na pré-análise. */
@Injectable({ providedIn: 'root' })
export class RascunhoDaConferenciaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** Sem chave de idempotência: repetir o que já está gravado não grava de novo. */
  gravar(
    local: LocalDaBancaDeAvaliacao,
    { avaliacaoId, etag, pedido }: GravacaoNoCadastro,
  ): Observable<ApiResult<RascunhoGravadoDto>> {
    const rota = ['avaliacoes', avaliacaoId, 'rascunho-da-conferencia'];
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, ...rota);
    return this.http.patch<ApiResult<RascunhoGravadoDto>>(url, pedido, {
      context: withVendorMime('rascunho-da-conferencia', 1, comRecusaDePermissaoTratadaNaChamada()),
      headers: new HttpHeaders({ 'If-Match': etag }),
    });
  }
}
