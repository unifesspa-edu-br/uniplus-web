import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult } from '@uniplus/shared-core/http';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type ListaDeConferenciaView = components['schemas']['ListaDeConferenciaDto'];
export type ItemDaListaDeConferenciaView = components['schemas']['ItemDaListaDto'];
export type ItemDaListaDeConferenciaInput = components['schemas']['ItemDaListaDeclarado'];
export type CriarListaDeConferenciaCommand =
  components['schemas']['CriarListaDeConferenciaCommand'];
export type EdicaoDaListaDeConferenciaInput =
  components['schemas']['EdicaoDaListaDeConferenciaInput'];

/**
 * Cliente do cadastro das listas de conferência, que orientam quem analisa em uma banca
 * (UNI-REQ-0668).
 *
 * As leituras são feitas pelas próprias telas com `useApiResource`; aqui ficam as escritas.
 * O PUT substitui nome, descrição e itens, o código não muda, e o DELETE desativa.
 *
 * API thin (ADR-0013): tipos do `schema.ts` gerado; resposta envelopada em `ApiResult<T>`;
 * a criação leva Idempotency-Key no `context` (ADR-0027).
 */
@Injectable({ providedIn: 'root' })
export class ListasDeConferenciaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  /** POST `/api/configuracao/admin/listas-de-conferencia` — cria a lista, já ativa. */
  criar(
    command: CriarListaDeConferenciaCommand,
    context: HttpContext,
  ): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.admin(), command, {
      context,
      headers: ACEITA_JSON,
    });
  }

  /** PUT `/api/configuracao/admin/listas-de-conferencia/{id}` */
  atualizar(id: string, input: EdicaoDaListaDeConferenciaInput): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.admin(id), input);
  }

  /** DELETE `/api/configuracao/admin/listas-de-conferencia/{id}` — desativa a lista. */
  desativar(id: string): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.admin(id));
  }

  /** POST `/api/configuracao/admin/listas-de-conferencia/{id}/ativacao` — reativa a lista. */
  ativar(id: string): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(this.admin(id, 'ativacao'), null);
  }

  private admin(...segmentos: readonly string[]): string {
    return [
      `${this.basePath}/api/configuracao/admin/listas-de-conferencia`,
      ...segmentos.map(encodeURIComponent),
    ].join('/');
  }
}

const ACEITA_JSON = new HttpHeaders({ Accept: 'application/json' });
