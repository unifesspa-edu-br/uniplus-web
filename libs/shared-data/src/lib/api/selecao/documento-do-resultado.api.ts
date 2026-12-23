import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  DocumentoDoResultadoDto,
  ImpedimentosDaPublicacaoDto,
} from './documento-do-resultado.contrato';
import type { AcessoDocumentoAPublicarDto } from './processos-seletivos.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/** O item do edital que decide a classificação. */
export interface ItemDoResultado {
  readonly processoSeletivoId: string;
  readonly produtoId: string;
}

/** Cliente do documento do resultado, gerado pelo sistema, e do que impede publicá-lo. */
@Injectable({ providedIn: 'root' })
export class DocumentoDoResultadoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /** Leitura demorada, que relê as inscrições: só ao abrir a tela ou a pedido da pessoa. */
  consultarImpedimentos(item: ItemDoResultado): Observable<ApiResult<ImpedimentosDaPublicacaoDto>> {
    return this.http.get<ApiResult<ImpedimentosDaPublicacaoDto>>(
      this.doItem(item, 'impedimentos-da-publicacao'),
      { context: withVendorMime('impedimentos-da-publicacao-do-resultado', 1) },
    );
  }

  /** O contexto leva a `Idempotency-Key`: pedir duas vezes não gera dois documentos. */
  pedirGeracao(
    item: ItemDoResultado,
    contexto: HttpContext,
  ): Observable<ApiResult<DocumentoDoResultadoDto>> {
    return this.http.post<ApiResult<DocumentoDoResultadoDto>>(
      this.doItem(item, 'documentos-do-resultado'),
      null,
      { context: withVendorMime('documento-do-resultado', 1, contexto) },
    );
  }

  consultar(
    item: ItemDoResultado,
    documentoId: string,
  ): Observable<ApiResult<DocumentoDoResultadoDto>> {
    return this.http.get<ApiResult<DocumentoDoResultadoDto>>(
      this.doItem(item, 'documentos-do-resultado', documentoId),
      { context: withVendorMime('documento-do-resultado', 1) },
    );
  }

  acessarArquivo(
    item: ItemDoResultado,
    documentoId: string,
    arquivoId: string,
  ): Observable<ApiResult<AcessoDocumentoAPublicarDto>> {
    const caminho = ['documentos-do-resultado', documentoId, 'arquivos', arquivoId, 'acesso'];
    return this.http.get<ApiResult<AcessoDocumentoAPublicarDto>>(this.doItem(item, ...caminho), {
      context: withVendorMime('acesso-documento-a-publicar', 1),
    });
  }

  private doItem(item: ItemDoResultado, ...segmentos: readonly string[]): string {
    const { processoSeletivoId, produtoId } = item;
    return this.rotas.doProcesso(processoSeletivoId, 'produtos-previstos', produtoId, ...segmentos);
  }
}
