import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  DocumentoDoResultadoDto,
  ImpedimentosDaPublicacaoDto,
} from './documento-do-resultado.contrato';
import type { AcessoDocumentoAPublicarDto } from './processos-seletivos.contrato';
import type { ChamadaDoResultado } from './resultado-preliminar.contrato';
import { rotaDoResultado } from './resultado-preliminar.request';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/** O item do edital que decide a classificação. */
export interface ItemDoResultado {
  readonly processoSeletivoId: string;
  readonly produtoId: string;
}

/** De onde sai o documento: o item do edital ou a chamada. */
export type OrigemDoDocumento = ItemDoResultado | ChamadaDoResultado;

/** O endereço do que fica abaixo da origem do documento. */
export function rotaDaOrigem(
  basePath: string,
  origem: OrigemDoDocumento,
  ...segmentos: readonly string[]
): string {
  if ('chamadaId' in origem) return rotaDoResultado(basePath, origem, ...segmentos);
  const { processoSeletivoId, produtoId } = origem;
  const doItem = ['produtos-previstos', produtoId, ...segmentos];
  return rotasDoProcesso(basePath).doProcesso(processoSeletivoId, ...doItem);
}

/** Cliente do documento do resultado, gerado pelo sistema, e do que impede publicar o do item. */
@Injectable({ providedIn: 'root' })
export class DocumentoDoResultadoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** Leitura demorada, que relê as inscrições: só ao abrir a tela ou a pedido da pessoa. */
  consultarImpedimentos(item: ItemDoResultado): Observable<ApiResult<ImpedimentosDaPublicacaoDto>> {
    return this.http.get<ApiResult<ImpedimentosDaPublicacaoDto>>(
      rotaDaOrigem(this.basePath, item, 'impedimentos-da-publicacao'),
      { context: withVendorMime('impedimentos-da-publicacao-do-resultado', 1) },
    );
  }

  /** O contexto leva a `Idempotency-Key`: pedir duas vezes não gera dois documentos. */
  pedirGeracao(
    origem: OrigemDoDocumento,
    contexto: HttpContext,
  ): Observable<ApiResult<DocumentoDoResultadoDto>> {
    return this.http.post<ApiResult<DocumentoDoResultadoDto>>(
      rotaDaOrigem(this.basePath, origem, 'documentos-do-resultado'),
      null,
      { context: withVendorMime('documento-do-resultado', 1, contexto) },
    );
  }

  consultar(
    origem: OrigemDoDocumento,
    documentoId: string,
  ): Observable<ApiResult<DocumentoDoResultadoDto>> {
    return this.http.get<ApiResult<DocumentoDoResultadoDto>>(
      rotaDaOrigem(this.basePath, origem, 'documentos-do-resultado', documentoId),
      { context: withVendorMime('documento-do-resultado', 1) },
    );
  }

  acessarArquivo(
    origem: OrigemDoDocumento,
    documentoId: string,
    arquivoId: string,
  ): Observable<ApiResult<AcessoDocumentoAPublicarDto>> {
    const caminho = ['documentos-do-resultado', documentoId, 'arquivos', arquivoId, 'acesso'];
    return this.http.get<ApiResult<AcessoDocumentoAPublicarDto>>(
      rotaDaOrigem(this.basePath, origem, ...caminho),
      {
        context: withVendorMime('acesso-documento-a-publicar', 1),
      },
    );
  }
}
