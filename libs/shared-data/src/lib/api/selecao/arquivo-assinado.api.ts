import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';
import type { ArquivoAssinadoDto, EnvioDoAssinadoIniciadoDto } from './arquivo-assinado.contrato';
import type { ItemDoResultado } from './documento-do-resultado.api';
import type { AcessoDocumentoAPublicarDto } from './processos-seletivos.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

export interface ArquivoGeradoDoResultado {
  readonly item: ItemDoResultado;
  readonly documentoId: string;
  readonly arquivoId: string;
}

@Injectable({ providedIn: 'root' })
export class ArquivoAssinadoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  iniciar(
    gerado: ArquivoGeradoDoResultado,
    context: HttpContext,
  ): Observable<ApiResult<EnvioDoAssinadoIniciadoDto>> {
    return this.http.post<ApiResult<EnvioDoAssinadoIniciadoDto>>(this.endereco(gerado), null, {
      context,
      headers: new HttpHeaders({ Accept: 'application/json' }),
    });
  }

  confirmar(
    gerado: ArquivoGeradoDoResultado,
    id: string,
    etag: string,
    context: HttpContext,
  ): Observable<ApiResult<ArquivoAssinadoDto>> {
    return this.http.post<ApiResult<ArquivoAssinadoDto>>(
      this.endereco(gerado, id, 'confirmacao'),
      { etag },
      {
        context,
        headers: new HttpHeaders({ Accept: 'application/json' }),
      },
    );
  }

  acessar(
    gerado: ArquivoGeradoDoResultado,
    id: string,
  ): Observable<ApiResult<AcessoDocumentoAPublicarDto>> {
    return this.http.get<ApiResult<AcessoDocumentoAPublicarDto>>(
      this.endereco(gerado, id, 'acesso'),
      {
        context: withVendorMime('acesso-documento-a-publicar', 1),
      },
    );
  }

  private endereco(gerado: ArquivoGeradoDoResultado, ...segmentos: string[]): string {
    const { item, documentoId, arquivoId } = gerado;
    return this.rotas.doProcesso(
      item.processoSeletivoId,
      'produtos-previstos',
      item.produtoId,
      'documentos-do-resultado',
      documentoId,
      'arquivos',
      arquivoId,
      'assinado',
      ...segmentos,
    );
  }
}
