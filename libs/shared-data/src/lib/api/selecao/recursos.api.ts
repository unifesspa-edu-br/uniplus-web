import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  ComprovanteDoRecursoDto,
  FormularioDoRecursoDto,
  ReciboDoRecursoDto,
  RecursoDaInscricaoDto,
  RecursoDto,
  RecursoRequest,
  VersaoDoRecursoDto,
} from './recursos.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/** Há um recurso por inscrição e prazo: o processo e o prazo o identificam no endereço. */
export interface IdentificacaoDoRecurso {
  readonly processoSeletivoId: string;
  readonly prazoDeRecursoId: string;
}

/**
 * Cliente do recurso da própria pessoa candidata contra um resultado preliminar. A inscrição é a do
 * dono do token; alterar exige o `If-Match` com o ETag da última versão.
 */
@Injectable({ providedIn: 'root' })
export class RecursosDaInscricaoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /** GET `…/inscricao/recursos` — os prazos de recurso da pessoa e o que ela pode fazer em cada um. */
  listar(
    processoSeletivoId: string,
    context?: HttpContext,
  ): Observable<ApiResult<readonly RecursoDaInscricaoDto[]>> {
    return this.http.get<ApiResult<readonly RecursoDaInscricaoDto[]>>(
      this.rotas.doProcesso(processoSeletivoId, 'inscricao', 'recursos'),
      { context: withVendorMime('recursos-da-inscricao', 1, context) },
    );
  }

  /** GET `…/recursos/{prazoId}/formulario` — o formulário, na versão do edital que rege o prazo. */
  obterFormulario(
    identificacao: IdentificacaoDoRecurso,
  ): Observable<ApiResult<FormularioDoRecursoDto>> {
    return this.http.get<ApiResult<FormularioDoRecursoDto>>(this.url(identificacao, 'formulario'), {
      context: withVendorMime('formulario-do-recurso', 1),
    });
  }

  /**
   * GET `…/recursos/{prazoId}` — a última versão enviada. O `ETag` da resposta (em `headers`)
   * identifica a versão e é o que a alteração devolve em `If-Match`.
   */
  obter(identificacao: IdentificacaoDoRecurso): Observable<ApiResult<RecursoDto>> {
    return this.http.get<ApiResult<RecursoDto>>(this.url(identificacao), {
      context: withVendorMime('recurso', 1),
    });
  }

  /** GET `…/recursos/{prazoId}/versoes` — as versões enviadas; vale a última. */
  listarVersoes(
    identificacao: IdentificacaoDoRecurso,
  ): Observable<ApiResult<readonly VersaoDoRecursoDto[]>> {
    return this.http.get<ApiResult<readonly VersaoDoRecursoDto[]>>(
      this.url(identificacao, 'versoes'),
      { context: withVendorMime('versoes-do-recurso', 1) },
    );
  }

  /** GET `…/recursos/{prazoId}/versoes/{numero}` — o comprovante de uma versão. */
  obterComprovante(
    identificacao: IdentificacaoDoRecurso,
    numero: number,
  ): Observable<ApiResult<ComprovanteDoRecursoDto>> {
    return this.http.get<ApiResult<ComprovanteDoRecursoDto>>(
      this.url(identificacao, 'versoes', String(numero)),
      { context: withVendorMime('comprovante-do-recurso', 1) },
    );
  }

  /**
   * POST `…/recursos/{prazoId}` — apresenta o recurso. A Idempotency-Key vem do `context` de quem
   * chama; o reenvio do mesmo conteúdo devolve o recibo já emitido.
   */
  apresentar(
    identificacao: IdentificacaoDoRecurso,
    request: RecursoRequest,
    context: HttpContext,
  ): Observable<ApiResult<ReciboDoRecursoDto>> {
    return this.http.post<ApiResult<ReciboDoRecursoDto>>(this.url(identificacao), request, {
      context: withVendorMime('recibo-do-recurso', 1, context),
    });
  }

  /**
   * PUT `…/recursos/{prazoId}` — altera o recurso com uma versão nova. A Idempotency-Key vem do
   * `context` de quem chama.
   */
  alterar(
    identificacao: IdentificacaoDoRecurso,
    request: RecursoRequest,
    eTag: string,
    context: HttpContext,
  ): Observable<ApiResult<ReciboDoRecursoDto>> {
    return this.http.put<ApiResult<ReciboDoRecursoDto>>(this.url(identificacao), request, {
      headers: { 'If-Match': eTag },
      context: withVendorMime('recibo-do-recurso', 1, context),
    });
  }

  private url(identificacao: IdentificacaoDoRecurso, ...segmentos: readonly string[]): string {
    const { processoSeletivoId, prazoDeRecursoId } = identificacao;
    return this.rotas.doProcesso(
      processoSeletivoId,
      'inscricao',
      'recursos',
      prazoDeRecursoId,
      ...segmentos,
    );
  }
}
