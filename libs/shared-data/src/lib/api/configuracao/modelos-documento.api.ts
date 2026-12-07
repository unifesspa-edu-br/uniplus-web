import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, janelaDaPagina, withVendorMime } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from './tokens';
import type { components } from './schema';
import type {
  ArquivoDoModeloDto,
  DadosDoModeloDeDocumento,
  InicioDoEnvioDeArquivoDto,
  ModeloDeDocumentoDto,
} from './modelos-documento.dto';

export interface ModelosDocumentoQuery {
  readonly tipoDeDocumentoId?: string;
  readonly situacao?: string;
  readonly cursor?: string;
  readonly direction?: 'next' | 'prev';
  readonly limit?: number;
}

@Injectable({ providedIn: 'root' })
export class ModelosDocumentoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private get url(): string {
    return `${this.basePath}/api/configuracao/admin/modelos-documento`;
  }
  private modelo(id: string): string {
    return `${this.url}/${encodeURIComponent(id)}`;
  }
  private arquivo(id: string, arquivoId: string): string {
    return `${this.modelo(id)}/arquivos/${encodeURIComponent(arquivoId)}`;
  }

  listar(
    query: ModelosDocumentoQuery = {},
  ): Observable<ApiResult<readonly ModeloDeDocumentoDto[]>> {
    let params = janelaDaPagina(new HttpParams(), query);
    if (query.tipoDeDocumentoId) params = params.set('tipoDeDocumentoId', query.tipoDeDocumentoId);
    if (query.situacao) params = params.set('situacao', query.situacao);
    return this.http.get<ApiResult<readonly ModeloDeDocumentoDto[]>>(this.url, {
      params,
      context: withVendorMime('modelo-documento', 1),
    });
  }

  obter(id: string): Observable<ApiResult<ModeloDeDocumentoDto>> {
    return this.http.get<ApiResult<ModeloDeDocumentoDto>>(this.modelo(id), {
      context: withVendorMime('modelo-documento', 1),
    });
  }

  criar(dados: DadosDoModeloDeDocumento, context: HttpContext): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.url, dados, { context });
  }

  atualizar(
    id: string,
    dados: components['schemas']['DeclaracaoDeModeloDeDocumento'],
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.modelo(id), dados, { context });
  }

  ativar(id: string, context: HttpContext): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(`${this.modelo(id)}/ativacao`, null, { context });
  }

  inativar(id: string, context: HttpContext): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(`${this.modelo(id)}/inativacao`, null, { context });
  }

  iniciarEnvio(
    id: string,
    dados: components['schemas']['EnvioDeArquivoDoModelo'],
    context: HttpContext,
  ): Observable<ApiResult<InicioDoEnvioDeArquivoDto>> {
    return this.http.post<ApiResult<InicioDoEnvioDeArquivoDto>>(
      `${this.modelo(id)}/arquivos`,
      dados,
      { context },
    );
  }

  confirmarArquivo(
    id: string,
    arquivoId: string,
    etag: string,
    context: HttpContext,
  ): Observable<ApiResult<ArquivoDoModeloDto>> {
    const dados: components['schemas']['ConfirmacaoDeArquivoDoModelo'] = { etag };
    return this.http.post<ApiResult<ArquivoDoModeloDto>>(
      `${this.arquivo(id, arquivoId)}/confirmacao`,
      dados,
      { context },
    );
  }

  retirarArquivo(id: string, arquivoId: string): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.arquivo(id, arquivoId));
  }

  acessoAoArquivo(
    id: string,
    arquivoId: string,
  ): Observable<ApiResult<components['schemas']['AcessoArquivoDoModeloDto']>> {
    return this.http.get<ApiResult<components['schemas']['AcessoArquivoDoModeloDto']>>(
      `${this.arquivo(id, arquivoId)}/acesso`,
      {
        context: withVendorMime('modelo-documento', 1),
      },
    );
  }
}
