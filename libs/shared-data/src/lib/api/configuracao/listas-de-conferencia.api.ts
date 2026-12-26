import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResult,
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type ListaDeConferenciaView = components['schemas']['ListaDeConferenciaDto'];
export type ItemDaListaDeConferenciaView = components['schemas']['ItemDaListaDto'];
export type ItemDaListaDeConferenciaInput = components['schemas']['ItemDaListaDeclarado'];
export type CriarListaDeConferenciaCommand =
  components['schemas']['CriarListaDeConferenciaCommand'];
export type EdicaoDaListaDeConferenciaInput =
  components['schemas']['EdicaoDaListaDeConferenciaInput'];

export interface ConsultaDasListas extends JanelaDaPagina {
  readonly ativo?: boolean;
}

/**
 * Cliente do cadastro das listas de conferência, que orientam quem analisa em uma banca
 * (UNI-REQ-0668).
 *
 * A tela do cadastro lê com `useApiResource`; daqui saem as escritas e a consulta por página de
 * quem escolhe uma lista em outra tela.
 * O PUT substitui nome, descrição e itens, o código não muda, e o DELETE desativa.
 *
 * API thin (ADR-0013): tipos do `schema.ts` gerado; resposta envelopada em `ApiResult<T>`;
 * a criação leva Idempotency-Key no `context` (ADR-0027).
 */
@Injectable({ providedIn: 'root' })
export class ListasDeConferenciaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  /** GET `/api/configuracao/admin/listas-de-conferencia` — lista paginada por cursor (ADR-0026). */
  listar(
    consulta: ConsultaDasListas,
    context: HttpContext = new HttpContext(),
  ): Observable<ApiResult<readonly ListaDeConferenciaView[]>> {
    const { ativo, ...janela } = consulta;
    const filtro =
      ativo === undefined ? new HttpParams() : new HttpParams().set('ativo', String(ativo));
    return this.http.get<ApiResult<readonly ListaDeConferenciaView[]>>(this.admin(), {
      params: janelaDaPagina(filtro, janela),
      context: withVendorMime('lista-de-conferencia', 1, context),
    });
  }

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
