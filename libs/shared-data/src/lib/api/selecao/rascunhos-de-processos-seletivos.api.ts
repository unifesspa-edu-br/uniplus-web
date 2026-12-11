import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime, janelaDaPagina } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from './documento-da-configuracao.contrato';
import type {
  ConformidadeLegalProcessoSeletivoDto,
  ConformidadeProcessoSeletivoDto,
  PublicarProcessoSeletivoRequest,
} from './processos-seletivos.contrato';
import type { components } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

export type RascunhoDeProcessoSeletivoResumoDto =
  components['schemas']['RascunhoDeProcessoSeletivoResumoDto'];

export interface RascunhosDeProcessosSeletivosQuery {
  readonly cursor?: string;
  readonly direction?: 'next' | 'prev';
  readonly limit?: number;
}

export type RascunhoCriadoResponse = components['schemas']['RascunhoCriadoResponse'];
export type RascunhoSubstituidoResponse = components['schemas']['RascunhoSubstituidoResponse'];

export type ProcessoCadastradoDoRascunhoResponse =
  components['schemas']['ProcessoCadastradoDoRascunhoResponse'];

export type RascunhoPublicadoResponse = components['schemas']['RascunhoPublicadoResponse'];

@Injectable({ providedIn: 'root' })
export class RascunhosDeProcessosSeletivosApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(SELECAO_BASE_PATH)}/api/selecao/rascunhos-de-processos-seletivos`;

  criar(documento: string, context: HttpContext): Observable<ApiResult<RascunhoCriadoResponse>> {
    return this.http.post<ApiResult<RascunhoCriadoResponse>>(this.base, documento, {
      context,
      headers: new HttpHeaders({
        Accept: 'application/json',
        'Content-Type': 'application/json',
      }),
    });
  }

  listar(
    query: RascunhosDeProcessosSeletivosQuery = {},
  ): Observable<ApiResult<readonly RascunhoDeProcessoSeletivoResumoDto[]>> {
    return this.http.get<ApiResult<readonly RascunhoDeProcessoSeletivoResumoDto[]>>(this.base, {
      params: janelaDaPagina(new HttpParams(), query),
      context: withVendorMime('resumo-de-rascunho-de-processo-seletivo', 1),
    });
  }

  private endereco(id: string, parte = ''): string {
    return `${this.base}/${encodeURIComponent(id)}${parte ? `/${parte}` : ''}`;
  }

  cadastrarProcesso(
    id: string,
    etag: string,
    context: HttpContext,
  ): Observable<ApiResult<ProcessoCadastradoDoRascunhoResponse>> {
    return this.http.post<ApiResult<ProcessoCadastradoDoRascunhoResponse>>(
      this.endereco(id, 'cadastro'),
      null,
      { context, headers: new HttpHeaders({ Accept: 'application/json', 'If-Match': etag }) },
    );
  }

  excluir(id: string, etag: string, context: HttpContext): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.endereco(id), {
      context,
      headers: new HttpHeaders({ 'If-Match': etag }),
    });
  }

  substituir(
    id: string,
    documento: string,
    etag: string,
    context: HttpContext,
  ): Observable<ApiResult<RascunhoSubstituidoResponse>> {
    return this.http.put<ApiResult<RascunhoSubstituidoResponse>>(this.endereco(id), documento, {
      context,
      headers: new HttpHeaders({
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'If-Match': etag,
      }),
    });
  }

  obter(id: string): Observable<ApiResult<DocumentoDaConfiguracao>> {
    return this.http.get<ApiResult<DocumentoDaConfiguracao>>(this.endereco(id), {
      context: withVendorMime('rascunho-de-processo-seletivo', 1),
    });
  }

  obterConformidade(id: string): Observable<ApiResult<ConformidadeProcessoSeletivoDto>> {
    return this.http.get<ApiResult<ConformidadeProcessoSeletivoDto>>(
      this.endereco(id, 'conformidade'),
      {
        context: withVendorMime('conformidade-processo-seletivo', 1),
      },
    );
  }

  obterConformidadeLegal(
    id: string,
    dataReferencia?: string,
  ): Observable<ApiResult<ConformidadeLegalProcessoSeletivoDto>> {
    const params = new HttpParams({
      fromObject: dataReferencia === undefined ? {} : { dataReferencia },
    });
    return this.http.get<ApiResult<ConformidadeLegalProcessoSeletivoDto>>(
      this.endereco(id, 'conformidade-legal'),
      {
        params,
        context: withVendorMime('conformidade-legal-processo-seletivo', 1),
      },
    );
  }

  publicar(
    id: string,
    request: PublicarProcessoSeletivoRequest,
    etag: string,
    context: HttpContext,
  ): Observable<ApiResult<RascunhoPublicadoResponse>> {
    return this.http.post<ApiResult<RascunhoPublicadoResponse>>(
      this.endereco(id, 'publicacao'),
      request,
      {
        context,
        headers: new HttpHeaders({ Accept: 'application/json', 'If-Match': etag }),
      },
    );
  }
}
