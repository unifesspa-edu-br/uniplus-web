import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from './documento-da-configuracao.contrato';
import type {
  ConformidadeLegalProcessoSeletivoDto,
  ConformidadeProcessoSeletivoDto,
  PublicarProcessoSeletivoRequest,
} from './processos-seletivos.contrato';
import type { components } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

export type RascunhoPublicadoResponse = components['schemas']['RascunhoPublicadoResponse'];

@Injectable({ providedIn: 'root' })
export class RascunhosDeProcessosSeletivosApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(SELECAO_BASE_PATH)}/api/selecao/rascunhos-de-processos-seletivos`;

  private endereco(id: string, parte = ''): string {
    return `${this.base}/${encodeURIComponent(id)}${parte ? `/${parte}` : ''}`;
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
