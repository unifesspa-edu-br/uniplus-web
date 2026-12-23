import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  AvaliacaoDaConvocacaoRequest,
  ConvocacaoDaInscricaoDto,
  FormularioDaConvocacaoDto,
  IdentificacaoDoFormularioDaConvocacao,
  RascunhoDaConvocacaoRequest,
} from './convocacoes.contrato';
import type { DocumentosDaInscricaoDto } from './inscricoes.contrato';
import { SELECAO_BASE_PATH } from './tokens';

/**
 * Cliente das convocações da inscrição do dono do token e dos formulários que cada uma pede.
 */
@Injectable({ providedIn: 'root' })
export class ConvocacoesApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /**
   * GET `…/inscricao/convocacoes` — da chamada mais antiga à mais recente. A lista é vazia para a
   * inscrição ativa sem convocação.
   */
  listar(processoSeletivoId: string): Observable<ApiResult<readonly ConvocacaoDaInscricaoDto[]>> {
    return this.http.get<ApiResult<readonly ConvocacaoDaInscricaoDto[]>>(
      this.url(processoSeletivoId),
      { context: withVendorMime('convocacoes-da-inscricao', 1) },
    );
  }

  /** GET `…/convocacoes/{convocacaoId}/formularios/{codigo}` — abre o formulário, sem gravar nada. */
  obterFormulario(
    formulario: IdentificacaoDoFormularioDaConvocacao,
  ): Observable<ApiResult<FormularioDaConvocacaoDto>> {
    return this.http.get<ApiResult<FormularioDaConvocacaoDto>>(this.urlDoFormulario(formulario), {
      context: withVendorMime('formulario-da-convocacao', 1),
    });
  }

  /**
   * PUT `…/convocacoes/{convocacaoId}/formularios/{codigo}` — salva o rascunho, aceito só no prazo e
   * antes do primeiro envio, e devolve o formulário como ficou, com o ETag novo. O ETag também muda
   * ao gravar em outra convocação e ao iniciar, confirmar ou remover arquivo; o fim da verificação de
   * um arquivo não o muda.
   */
  salvarRascunho(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    request: RascunhoDaConvocacaoRequest,
    eTag: string,
  ): Observable<ApiResult<FormularioDaConvocacaoDto>> {
    return this.http.put<ApiResult<FormularioDaConvocacaoDto>>(
      this.urlDoFormulario(formulario),
      request,
      {
        headers: { 'If-Match': eTag },
        context: withVendorMime('formulario-da-convocacao', 1),
      },
    );
  }

  /**
   * POST `…/convocacoes/{convocacaoId}/formularios/{codigo}/avaliacoes` — os documentos exigidos
   * diante das respostas da tela, sem gravar nada nem conferir o prazo.
   */
  avaliar(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    request: AvaliacaoDaConvocacaoRequest,
  ): Observable<ApiResult<DocumentosDaInscricaoDto>> {
    return this.http.post<ApiResult<DocumentosDaInscricaoDto>>(
      `${this.urlDoFormulario(formulario)}/avaliacoes`,
      request,
      { context: withVendorMime('avaliacao-da-convocacao', 1) },
    );
  }

  private url(processoSeletivoId: string): string {
    return `${this.basePath}/api/selecao/processos-seletivos/${encodeURIComponent(processoSeletivoId)}/inscricao/convocacoes`;
  }

  private urlDoFormulario(formulario: IdentificacaoDoFormularioDaConvocacao): string {
    const { processoSeletivoId, convocacaoId, formularioCodigo } = formulario;
    return `${this.url(processoSeletivoId)}/${encodeURIComponent(convocacaoId)}/formularios/${encodeURIComponent(formularioCodigo)}`;
  }
}
