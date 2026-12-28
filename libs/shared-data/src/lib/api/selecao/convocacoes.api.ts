import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import type { ConfirmacaoDoEmailDto } from './confirmacao-do-email.contrato';
import type {
  AvaliacaoDaConvocacaoRequest,
  ComprovanteDaConvocacaoDto,
  ConsultaDeVinculoDto,
  ConvocacaoDaInscricaoDto,
  FormularioDaConvocacaoDto,
  IdentificacaoDaConvocacao,
  IdentificacaoDoFormularioDaConvocacao,
  RascunhoDaConvocacaoRequest,
  ReciboDaConvocacaoDto,
} from './convocacoes.contrato';
import type {
  ArquivoDaApresentacaoDto,
  ConfirmarEnvioDeDocumentoDaInscricaoRequest,
  DocumentosDaInscricaoDto,
  IniciarEnvioDeDocumentoDaInscricaoDto,
  IniciarEnvioDeDocumentoDaInscricaoRequest,
} from './inscricoes.contrato';
import type { PedidosDeReenvioDto } from './pedidos-de-reenvio.contrato';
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

  pedirCodigoDeConfirmacaoDoEmail(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    endereco: string,
  ): Observable<ApiResult<ConfirmacaoDoEmailDto>> {
    return this.http.post<ApiResult<ConfirmacaoDoEmailDto>>(
      `${this.urlDoFormulario(formulario)}/confirmacao-do-email/codigo`,
      { endereco },
    );
  }

  confirmarEmail(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    codigo: string,
  ): Observable<ApiResult<ConfirmacaoDoEmailDto>> {
    return this.http.post<ApiResult<ConfirmacaoDoEmailDto>>(
      `${this.urlDoFormulario(formulario)}/confirmacao-do-email`,
      { codigo },
    );
  }

  /**
   * POST `…/formularios/{codigo}/envio` — envia o que está gravado com o corpo por cima e emite o
   * comprovante. O mesmo pedido envia de novo, dentro do prazo. O ETag novo vem no cabeçalho, e o
   * formulário precisa ser relido antes de qualquer outra gravação. A Idempotency-Key vem do `context`.
   */
  enviar(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    request: RascunhoDaConvocacaoRequest,
    eTag: string,
    context: HttpContext,
  ): Observable<ApiResult<ReciboDaConvocacaoDto>> {
    const chave = context.get(IDEMPOTENCY_KEY_TOKEN);
    const opcoes = {
      headers: { 'If-Match': eTag },
      context: withVendorMime('recibo-da-convocacao', 1).set(IDEMPOTENCY_KEY_TOKEN, chave),
    };
    const url = `${this.urlDoFormulario(formulario)}/envio`;
    return this.http.post<ApiResult<ReciboDaConvocacaoDto>>(url, request, opcoes);
  }

  /** GET `…/formularios/{codigo}/comprovantes/{numero}` — o comprovante de um envio, a contar de 1. */
  obterComprovante(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    numero: number,
  ): Observable<ApiResult<ComprovanteDaConvocacaoDto>> {
    return this.http.get<ApiResult<ComprovanteDaConvocacaoDto>>(
      `${this.urlDoFormulario(formulario)}/comprovantes/${numero}`,
      { context: withVendorMime('comprovante-da-convocacao', 1) },
    );
  }

  /**
   * DELETE `…/formularios/{codigo}/correcao-pendente` — desfaz os arquivos acrescentados e retirados
   * depois do último envio.
   */
  descartarAlteracoesDeArquivos(
    formulario: IdentificacaoDoFormularioDaConvocacao,
  ): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(
      `${this.urlDoFormulario(formulario)}/correcao-pendente`,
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

  /**
   * POST `…/formularios/{codigo}/documentos/envios` — confere a exigência e o prazo e devolve a URL
   * pré-assinada de PUT. A Idempotency-Key vem do `context` de quem chama.
   */
  iniciarEnvioDeDocumento(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    request: IniciarEnvioDeDocumentoDaInscricaoRequest,
    context: HttpContext,
  ): Observable<ApiResult<IniciarEnvioDeDocumentoDaInscricaoDto>> {
    return this.http.post<ApiResult<IniciarEnvioDeDocumentoDaInscricaoDto>>(
      `${this.urlDosDocumentos(formulario)}/envios`,
      request,
      { context },
    );
  }

  /**
   * POST `…/documentos/envios/{arquivoId}/confirmacao` — registra o arquivo com o ETag que o
   * armazenamento devolveu no PUT, que não é o ETag do formulário, e o devolve em verificação.
   */
  confirmarEnvioDeDocumento(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    arquivoId: string,
    request: ConfirmarEnvioDeDocumentoDaInscricaoRequest,
    context: HttpContext,
  ): Observable<ApiResult<ArquivoDaApresentacaoDto>> {
    return this.http.post<ApiResult<ArquivoDaApresentacaoDto>>(
      `${this.urlDosDocumentos(formulario)}/envios/${encodeURIComponent(arquivoId)}/confirmacao`,
      request,
      { context },
    );
  }

  /** DELETE `…/documentos/arquivos/{arquivoId}` — remove o arquivo, em todas as convocações da inscrição. */
  removerArquivoDeDocumento(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    arquivoId: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(
      `${this.urlDosDocumentos(formulario)}/arquivos/${encodeURIComponent(arquivoId)}`,
      { context },
    );
  }

  /**
   * GET `…/convocacoes/{convocacaoId}/pedidos-de-reenvio` — os pedidos de reenvio e os pareceres
   * preliminares da convocação. Sem nada, as duas listas vêm vazias.
   */
  listarPedidosDeReenvio(
    convocacao: IdentificacaoDaConvocacao,
  ): Observable<ApiResult<PedidosDeReenvioDto>> {
    return this.http.get<ApiResult<PedidosDeReenvioDto>>(
      `${this.urlDaConvocacao(convocacao)}/pedidos-de-reenvio`,
      { context: withVendorMime('pedidos-de-reenvio-da-convocacao', 1) },
    );
  }

  /**
   * POST `…/convocacoes/{convocacaoId}/consulta-de-vinculo` — verifica se a pessoa tem vínculo ativo
   * de graduação na Unifesspa. A verificação que não se completa também é sucesso, com `PENDENTE`, e a
   * resposta pode levar 12 segundos. Não muda o ETag do formulário.
   */
  consultarVinculo(
    convocacao: IdentificacaoDaConvocacao,
  ): Observable<ApiResult<ConsultaDeVinculoDto>> {
    return this.http.post<ApiResult<ConsultaDeVinculoDto>>(
      `${this.urlDaConvocacao(convocacao)}/consulta-de-vinculo`,
      null,
      { context: withVendorMime('consulta-de-vinculo', 1) },
    );
  }

  private url(processoSeletivoId: string): string {
    return `${this.basePath}/api/selecao/processos-seletivos/${encodeURIComponent(processoSeletivoId)}/inscricao/convocacoes`;
  }

  private urlDaConvocacao({ processoSeletivoId, convocacaoId }: IdentificacaoDaConvocacao): string {
    return `${this.url(processoSeletivoId)}/${encodeURIComponent(convocacaoId)}`;
  }

  private urlDoFormulario(formulario: IdentificacaoDoFormularioDaConvocacao): string {
    return `${this.urlDaConvocacao(formulario)}/formularios/${encodeURIComponent(formulario.formularioCodigo)}`;
  }

  private urlDosDocumentos(formulario: IdentificacaoDoFormularioDaConvocacao): string {
    return `${this.urlDoFormulario(formulario)}/documentos`;
  }
}
