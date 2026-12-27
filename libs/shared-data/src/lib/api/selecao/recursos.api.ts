import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  AcessoArquivoDoCandidatoDto,
  ArquivoDaApresentacaoDto,
  ConfirmarEnvioDeDocumentoDaInscricaoRequest,
  IniciarEnvioDeDocumentoDaInscricaoDto,
} from './inscricoes.contrato';
import type {
  ComprovanteDoRecursoDto,
  FormularioDoRecursoDto,
  IniciarEnvioDeDocumentoDoRecursoRequest,
  ReciboDoRecursoDto,
  RecursoDaInscricaoDto,
  RecursoDto,
  RecursoRequest,
  ResultadoDaInscricaoDto,
  VersaoDoRecursoDto,
} from './recursos.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

export interface IdentificacaoDoRecurso {
  readonly processoSeletivoId: string;
  readonly prazoDeRecursoId: string;
}

@Injectable({ providedIn: 'root' })
export class RecursosDaInscricaoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  listarResultados(
    processoSeletivoId: string,
  ): Observable<ApiResult<readonly ResultadoDaInscricaoDto[]>> {
    return this.http.get<ApiResult<readonly ResultadoDaInscricaoDto[]>>(
      this.rotas.doProcesso(processoSeletivoId, 'inscricao', 'resultados'),
      { context: withVendorMime('resultados-da-inscricao', 1) },
    );
  }

  listar(processoSeletivoId: string): Observable<ApiResult<readonly RecursoDaInscricaoDto[]>> {
    return this.http.get<ApiResult<readonly RecursoDaInscricaoDto[]>>(
      this.rotas.doProcesso(processoSeletivoId, 'inscricao', 'recursos'),
      { context: withVendorMime('recursos-da-inscricao', 1) },
    );
  }

  obterFormulario(
    identificacao: IdentificacaoDoRecurso,
  ): Observable<ApiResult<FormularioDoRecursoDto>> {
    return this.http.get<ApiResult<FormularioDoRecursoDto>>(this.url(identificacao, 'formulario'), {
      context: withVendorMime('formulario-do-recurso', 1),
    });
  }

  obter(identificacao: IdentificacaoDoRecurso): Observable<ApiResult<RecursoDto>> {
    return this.http.get<ApiResult<RecursoDto>>(this.url(identificacao), {
      context: withVendorMime('recurso', 1),
    });
  }

  listarVersoes(
    identificacao: IdentificacaoDoRecurso,
  ): Observable<ApiResult<readonly VersaoDoRecursoDto[]>> {
    return this.http.get<ApiResult<readonly VersaoDoRecursoDto[]>>(
      this.url(identificacao, 'versoes'),
      {
        context: withVendorMime('versoes-do-recurso', 1),
      },
    );
  }

  obterComprovante(
    identificacao: IdentificacaoDoRecurso,
    numero: number,
  ): Observable<ApiResult<ComprovanteDoRecursoDto>> {
    return this.http.get<ApiResult<ComprovanteDoRecursoDto>>(
      this.url(identificacao, 'versoes', String(numero)),
      {
        context: withVendorMime('comprovante-do-recurso', 1),
      },
    );
  }

  apresentar(
    identificacao: IdentificacaoDoRecurso,
    request: RecursoRequest,
    context: HttpContext,
  ): Observable<ApiResult<ReciboDoRecursoDto>> {
    return this.http.post<ApiResult<ReciboDoRecursoDto>>(this.url(identificacao), request, {
      context: withVendorMime('recibo-do-recurso', 1, context),
    });
  }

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

  iniciarEnvioDeDocumento(
    identificacao: IdentificacaoDoRecurso,
    request: IniciarEnvioDeDocumentoDoRecursoRequest,
    context: HttpContext,
  ): Observable<ApiResult<IniciarEnvioDeDocumentoDaInscricaoDto>> {
    return this.http.post<ApiResult<IniciarEnvioDeDocumentoDaInscricaoDto>>(
      this.url(identificacao, 'documentos', 'envios'),
      request,
      { context },
    );
  }

  confirmarEnvioDeDocumento(
    identificacao: IdentificacaoDoRecurso,
    arquivoId: string,
    request: ConfirmarEnvioDeDocumentoDaInscricaoRequest,
    context: HttpContext,
  ): Observable<ApiResult<ArquivoDaApresentacaoDto>> {
    return this.http.post<ApiResult<ArquivoDaApresentacaoDto>>(
      this.url(identificacao, 'documentos', 'envios', arquivoId, 'confirmacao'),
      request,
      { context },
    );
  }

  obterAcessoAoArquivo(
    identificacao: IdentificacaoDoRecurso,
    arquivoId: string,
  ): Observable<ApiResult<AcessoArquivoDoCandidatoDto>> {
    return this.http.get<ApiResult<AcessoArquivoDoCandidatoDto>>(
      this.url(identificacao, 'documentos', 'arquivos', arquivoId, 'acesso'),
      {
        context: withVendorMime('acesso-arquivo-do-candidato', 1),
      },
    );
  }

  removerArquivo(
    identificacao: IdentificacaoDoRecurso,
    arquivoId: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(
      this.url(identificacao, 'documentos', 'arquivos', arquivoId),
      { context },
    );
  }

  private url(identificacao: IdentificacaoDoRecurso, ...segmentos: readonly string[]): string {
    return this.rotas.doProcesso(
      identificacao.processoSeletivoId,
      'inscricao',
      'recursos',
      identificacao.prazoDeRecursoId,
      ...segmentos,
    );
  }
}
