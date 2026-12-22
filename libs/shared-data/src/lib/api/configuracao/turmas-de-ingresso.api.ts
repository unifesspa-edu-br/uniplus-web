import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type TurmaDeIngressoDto = components['schemas']['TurmaDeIngressoDto'];
export type DadosDaTurmaDeIngresso = components['schemas']['DadosDaTurmaDeIngresso'];

/**
 * Escritas das turmas de ingresso de uma oferta de curso. A leitura é reativa e fica com a tela
 * (`useApiResource`), no tipo de mídia `turma-de-ingresso` v1.
 */
@Injectable({ providedIn: 'root' })
export class TurmasDeIngressoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  /** Cadastra a turma e devolve o identificador dela. `context` leva a `Idempotency-Key`. */
  cadastrar(
    ofertaId: string,
    dados: DadosDaTurmaDeIngresso,
    context: HttpContext,
  ): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.urlDasTurmas(ofertaId), dados, {
      context,
      headers: new HttpHeaders({ Accept: 'application/json' }),
    });
  }

  /** Substitui os dados da turma. `context` leva a `Idempotency-Key`. */
  alterar(
    ofertaId: string,
    turmaId: string,
    dados: DadosDaTurmaDeIngresso,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.urlDaTurma(ofertaId, turmaId), dados, { context });
  }

  /** Apaga a turma em definitivo: o número e o nome dela podem ser usados de novo. */
  excluir(ofertaId: string, turmaId: string): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.urlDaTurma(ofertaId, turmaId));
  }

  private urlDasTurmas(ofertaId: string): string {
    return `${this.basePath}/api/configuracao/admin/ofertas-curso/${encodeURIComponent(ofertaId)}/turmas`;
  }

  private urlDaTurma(ofertaId: string, turmaId: string): string {
    return `${this.urlDasTurmas(ofertaId)}/${encodeURIComponent(turmaId)}`;
  }
}
