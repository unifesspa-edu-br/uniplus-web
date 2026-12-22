import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type AssinanteDto = components['schemas']['AssinanteDto'];
export type CadastrarAssinanteRequest = components['schemas']['CadastrarAssinanteRequest'];

/**
 * Escritas do cadastro de assinantes de uma unidade. A leitura da lista é reativa e fica com a tela
 * (`useApiResource`), no tipo de mídia `assinante` v1.
 */
@Injectable({ providedIn: 'root' })
export class AssinantesApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  /** Cadastra a pessoa e envia o convite. `context` leva a `Idempotency-Key`. */
  cadastrar(
    unidadeId: string,
    dados: CadastrarAssinanteRequest,
    context: HttpContext,
  ): Observable<ApiResult<AssinanteDto>> {
    return this.http.post<ApiResult<AssinanteDto>>(this.urlDaUnidade(unidadeId), dados, {
      context,
      headers: new HttpHeaders({ Accept: 'application/json' }),
    });
  }

  /** Reenvia o convite de quem está ativo e com o aceite pendente. `versao` é a lida do cadastro. */
  reenviarConvite(
    unidadeId: string,
    assinanteId: string,
    versao: number,
  ): Observable<ApiResult<AssinanteDto>> {
    return this.http.post<ApiResult<AssinanteDto>>(
      `${this.urlDoAssinante(unidadeId, assinanteId)}/reenvio-do-convite`,
      null,
      { headers: comVersao(versao) },
    );
  }

  /** O endereço da lista de uma unidade, o mesmo que o cadastro recebe. */
  urlDaUnidade(unidadeId: string): string {
    return `${this.basePath}/api/configuracao/unidades/${encodeURIComponent(unidadeId)}/assinantes`;
  }

  private urlDoAssinante(unidadeId: string, assinanteId: string): string {
    return `${this.urlDaUnidade(unidadeId)}/${encodeURIComponent(assinanteId)}`;
  }
}

/** A escrita sobre um cadastro existente só vale sobre a versão que a tela leu. */
function comVersao(versao: number): HttpHeaders {
  return new HttpHeaders({ Accept: 'application/json', 'If-Match': `"${versao}"` });
}
