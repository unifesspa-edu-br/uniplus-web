import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResult,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  withVendorMime,
} from '@uniplus/shared-core/http';
import type {
  AcessoDocumentoAPublicarDto,
  DocumentoAPublicarDto,
  IniciarEnvioDoDocumentoAPublicarDto,
  IniciarEnvioDoDocumentoDaFaseRequest,
} from './processos-seletivos.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

export interface FaseDoProcesso {
  readonly processoId: string;
  readonly faseId: string;
}

/**
 * Cliente dos documentos a publicar de uma fase: quem publica pela unidade que a conduz envia, abre e
 * remove por aqui. O edital, a retificação e o ato sem fase seguem em `DocumentosEAtosDoProcessoApi`.
 */
@Injectable({ providedIn: 'root' })
export class DocumentosDaFaseAPublicarApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  listar(
    fase: FaseDoProcesso,
    contexto?: HttpContext,
  ): Observable<ApiResult<readonly DocumentoAPublicarDto[]>> {
    return this.http.get<ApiResult<readonly DocumentoAPublicarDto[]>>(this.rota(fase), {
      context: withVendorMime('documento-a-publicar', 1, contexto),
    });
  }

  /** O documento é sempre o de um ato: o corpo não declara a finalidade. */
  iniciarEnvio(
    fase: FaseDoProcesso,
    request: IniciarEnvioDoDocumentoDaFaseRequest,
    context: HttpContext,
  ): Observable<ApiResult<IniciarEnvioDoDocumentoAPublicarDto>> {
    return this.http.post<ApiResult<IniciarEnvioDoDocumentoAPublicarDto>>(
      this.rota(fase),
      request,
      { context: comRecusaNaTela(context), headers: ACEITA_JSON },
    );
  }

  confirmarEnvio(
    fase: FaseDoProcesso,
    documentoAPublicarId: string,
    etag: string,
    context: HttpContext,
  ): Observable<ApiResult<DocumentoAPublicarDto>> {
    const url = this.rota(fase, documentoAPublicarId, 'confirmacao');
    const opcoes = { context: comRecusaNaTela(context), headers: ACEITA_JSON };
    return this.http.post<ApiResult<DocumentoAPublicarDto>>(url, { etag }, opcoes);
  }

  obterAcesso(
    fase: FaseDoProcesso,
    documentoAPublicarId: string,
  ): Observable<ApiResult<AcessoDocumentoAPublicarDto>> {
    return this.http.get<ApiResult<AcessoDocumentoAPublicarDto>>(
      this.rota(fase, documentoAPublicarId, 'acesso'),
      { context: withVendorMime('acesso-documento-a-publicar', 1) },
    );
  }

  /** Só o documento que nenhum ato publicou sai; o publicado a API recusa. */
  remover(fase: FaseDoProcesso, documentoAPublicarId: string): Observable<ApiResult<void>> {
    const context = comRecusaNaTela(new HttpContext());
    return this.http.delete<ApiResult<void>>(this.rota(fase, documentoAPublicarId), { context });
  }

  private rota({ processoId, faseId }: FaseDoProcesso, ...final: string[]): string {
    const segmentos = ['fases', faseId, 'documentos-a-publicar', ...final];
    return this.rotas.doProcesso(processoId, ...segmentos);
  }
}

/** A recusa de permissão fica junto do arquivo: a frase da API diz qual falta. */
function comRecusaNaTela(contexto: HttpContext): HttpContext {
  return contexto.set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true);
}

const ACEITA_JSON = new HttpHeaders({ Accept: 'application/json' });
