import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type AssinanteDto = components['schemas']['AssinanteDto'];
export type CadastrarAssinanteRequest = components['schemas']['CadastrarAssinanteRequest'];
export type AlterarAssinanteRequest = components['schemas']['AlterarAssinanteRequest'];
export type ContatosDoAssinanteDto = components['schemas']['ContatosDoAssinanteDto'];

/**
 * Escritas do cadastro de assinantes de uma unidade. As leituras são reativas e ficam com a tela
 * (`useApiResource`): a lista e o cadastro no tipo de mídia `assinante` v1, e os contatos, cuja
 * leitura a API registra, em `contatos-de-assinante` v1.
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
    return this.executarAcao(
      `${this.urlDoAssinante(unidadeId, assinanteId)}/reenvio-do-convite`,
      versao,
    );
  }

  /** Altera só o que foi enviado; o que fica de fora se mantém. */
  alterar(
    unidadeId: string,
    assinanteId: string,
    versao: number,
    dados: AlterarAssinanteRequest,
  ): Observable<ApiResult<AssinanteDto>> {
    return this.http.patch<ApiResult<AssinanteDto>>(
      this.urlDoAssinante(unidadeId, assinanteId),
      dados,
      { headers: comVersao(versao) },
    );
  }

  transferir(
    unidadeId: string,
    assinanteId: string,
    versao: number,
    unidadeDeDestinoId: string,
  ): Observable<ApiResult<AssinanteDto>> {
    return this.executarAcao(
      `${this.urlDoAssinante(unidadeId, assinanteId)}/transferencia`,
      versao,
      {
        unidadeDeDestinoId,
      },
    );
  }

  desativar(
    unidadeId: string,
    assinanteId: string,
    versao: number,
  ): Observable<ApiResult<AssinanteDto>> {
    return this.executarAcao(`${this.urlDoAssinante(unidadeId, assinanteId)}/desativacao`, versao);
  }

  reativar(
    unidadeId: string,
    assinanteId: string,
    versao: number,
  ): Observable<ApiResult<AssinanteDto>> {
    return this.executarAcao(`${this.urlDoAssinante(unidadeId, assinanteId)}/reativacao`, versao);
  }

  /** Só se remove quem nunca aceitou. */
  remover(unidadeId: string, assinanteId: string, versao: number): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.urlDoAssinante(unidadeId, assinanteId), {
      headers: comVersao(versao),
    });
  }

  /** O endereço da lista de uma unidade, o mesmo que o cadastro recebe. */
  urlDaUnidade(unidadeId: string): string {
    return `${this.basePath}/api/configuracao/unidades/${encodeURIComponent(unidadeId)}/assinantes`;
  }

  urlDoAssinante(unidadeId: string, assinanteId: string): string {
    return `${this.urlDaUnidade(unidadeId)}/${encodeURIComponent(assinanteId)}`;
  }

  private executarAcao(
    endereco: string,
    versao: number,
    corpo: object | null = null,
  ): Observable<ApiResult<AssinanteDto>> {
    return this.http.post<ApiResult<AssinanteDto>>(endereco, corpo, { headers: comVersao(versao) });
  }
}

/** A escrita sobre um cadastro existente só vale sobre a versão que a tela leu. */
function comVersao(versao: number): HttpHeaders {
  return new HttpHeaders({ Accept: 'application/json', 'If-Match': `"${versao}"` });
}
