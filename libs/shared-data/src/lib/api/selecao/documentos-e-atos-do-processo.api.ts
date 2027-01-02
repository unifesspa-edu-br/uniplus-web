import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  AcessoDocumentoAPublicarDto,
  AnexoDoEditalDto,
  DefinirAnexosDoEditalRequest,
  AtoDoProcessoDto,
  AtoPublicadoDto,
  CampoDivulgacaoDto,
  DocumentoAPublicarDto,
  FinalidadeDoDocumentoCodigo,
  IniciarEnvioDoDocumentoAPublicarDto,
  IniciarEnvioDoDocumentoAPublicarRequest,
  ProdutosPrevistosDoProcessoDto,
  PublicarAtoAvulsoDoProcessoRequest,
  PublicarProdutoDoEditalRequest,
} from './processos-seletivos.contrato';
import type {
  ChamadaDoResultado,
  ConferenciaDoResultadoPreliminar,
  PublicarResultadoDaChamadaRequest,
} from './resultado-preliminar.contrato';
import { rotaDoResultado } from './resultado-preliminar.request';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/** Cliente dos documentos a publicar e dos atos do processo seletivo. */
@Injectable({ providedIn: 'root' })
export class DocumentosEAtosDoProcessoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly rotas = rotasDoProcesso(this.basePath);

  listarAnexosDoEdital(
    processoSeletivoId: string,
  ): Observable<ApiResult<readonly AnexoDoEditalDto[]>> {
    return this.http.get<ApiResult<readonly AnexoDoEditalDto[]>>(
      this.rotas.doProcesso(processoSeletivoId, 'edital', 'anexos'),
      { context: withVendorMime('anexo-do-edital', 1) },
    );
  }

  definirAnexosDoEdital(
    processoSeletivoId: string,
    request: DefinirAnexosDoEditalRequest,
  ): Observable<ApiResult<readonly AnexoDoEditalDto[]>> {
    return this.http.put<ApiResult<readonly AnexoDoEditalDto[]>>(
      this.rotas.doProcesso(processoSeletivoId, 'edital', 'anexos'),
      request,
    );
  }

  removerDocumentoAPublicar(
    processoSeletivoId: string,
    documentoAPublicarId: string,
  ): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(
      this.rotas.doProcesso(processoSeletivoId, 'documentos-a-publicar', documentoAPublicarId),
    );
  }

  /**
   * GET `/api/selecao/processos-seletivos/{id}/documentos-a-publicar` — todos os
   * documentos a publicar registrados no processo, pendentes e confirmados.
   *
   * É a leitura que permite retomar o anexo depois de um refresh: o cliente
   * não guarda o `documentoAPublicarId` nem a URL assinada, então é daqui que o
   * editor descobre o que já existe. Havendo mais de um documento confirmado,
   * a escolha do oficial é do administrador — `criadoEm` e `confirmadoEm`
   * servem para apresentá-los, não para o frontend eleger o mais recente.
   *
   * `finalidade` restringe a coleção a um tipo de documento. A escolha do edital oficial pede só
   * `documentoDoEdital`: os anexos do edital vivem na mesma coleção e não são candidatos a oficial.
   *
   * A coleção não é paginada: um processo tem poucos documentos por natureza.
   */
  listarDocumentosAPublicar(
    processoSeletivoId: string,
    finalidade?: FinalidadeDoDocumentoCodigo,
    contexto?: HttpContext,
  ): Observable<ApiResult<readonly DocumentoAPublicarDto[]>> {
    const params =
      finalidade === undefined ? new HttpParams() : new HttpParams().set('finalidade', finalidade);
    return this.http.get<ApiResult<readonly DocumentoAPublicarDto[]>>(
      this.rotas.doProcesso(processoSeletivoId, 'documentos-a-publicar'),
      { params, context: withVendorMime('documento-a-publicar', 1, contexto) },
    );
  }

  /**
   * GET `/api/selecao/processos-seletivos/{id}/atos` — os atos do processo, do mais recente ao
   * mais antigo, cada um com o documento principal e os anexos que publicou. É daqui que a tela lê
   * os anexos do edital da versão vigente, já que o ato guarda o que a versão congelou.
   */
  listarAtosDoProcesso(
    processoSeletivoId: string,
  ): Observable<ApiResult<readonly AtoDoProcessoDto[]>> {
    return this.http.get<ApiResult<readonly AtoDoProcessoDto[]>>(
      this.rotas.doProcesso(processoSeletivoId, 'atos'),
      { context: withVendorMime('ato-do-processo', 1) },
    );
  }

  /**
   * POST `/api/selecao/processos-seletivos/{id}/atos` — publica um documento avulso do processo
   * (aviso, comunicado, errata), com o documento principal e os anexos já enviados, e a correção de
   * um ato publicado quando o corpo cita `atoCorrigidoId` e o motivo.
   *
   * Responde 201: o ato é publicado e divulgado na mesma operação. As recusas de negócio
   * (processo sem página pública, tipo que não serve a documento avulso, documento já usado)
   * chegam como `ApiResult.fail` com o `ProblemDetails` do 422, e o ato já corrigido ou a vaga do
   * tipo ocupada, com o do 409; em ambos nada fica gravado.
   */
  publicarAtoAvulso(
    processoSeletivoId: string,
    request: PublicarAtoAvulsoDoProcessoRequest,
    context: HttpContext,
  ): Observable<ApiResult<AtoPublicadoDto>> {
    return this.http.post<ApiResult<AtoPublicadoDto>>(
      this.rotas.doProcesso(processoSeletivoId, 'atos'),
      request,
      { context, headers: new HttpHeaders({ Accept: 'application/json' }) },
    );
  }

  /**
   * GET `/api/selecao/processos-seletivos/{id}/produtos-previstos` — os atos que o cronograma da
   * versão vigente declara publicar, por fase e etapa, cada um com a situação, as correções e o
   * que o impede de sair agora. Traz também a política de divulgação do certame, a da versão
   * vigente.
   */
  obterProdutosPrevistos(
    processoSeletivoId: string,
  ): Observable<ApiResult<ProdutosPrevistosDoProcessoDto>> {
    return this.http.get<ApiResult<ProdutosPrevistosDoProcessoDto>>(
      this.rotas.doProcesso(processoSeletivoId, 'produtos-previstos'),
      { context: withVendorMime('produtos-previstos-do-processo', 1) },
    );
  }

  /**
   * POST `/api/selecao/processos-seletivos/{id}/produtos-previstos/{produtoId}/publicacoes` —
   * publica um item que o edital declara, ou a correção de uma publicação dele quando o corpo cita
   * `atoCorrigidoId` e o motivo. O tipo do ato vem do item; no resultado, o corpo leva a
   * confirmação da política de divulgação.
   *
   * Responde 201: o ato é publicado e divulgado na mesma operação. As recusas de negócio
   * (item já publicado, definitivo antes do preliminar, política não confirmada) chegam como
   * `ApiResult.fail` com o `ProblemDetails` do 422, e a vaga do tipo ocupada ou o ato já
   * corrigido, com o do 409; em ambos nada fica gravado.
   */
  publicarProdutoPrevisto(
    processoSeletivoId: string,
    produtoId: string,
    request: PublicarProdutoDoEditalRequest,
    context: HttpContext,
  ): Observable<ApiResult<AtoPublicadoDto>> {
    return this.http.post<ApiResult<AtoPublicadoDto>>(
      this.rotas.doProcesso(processoSeletivoId, 'produtos-previstos', produtoId, 'publicacoes'),
      request,
      { context, headers: new HttpHeaders({ Accept: 'application/json' }) },
    );
  }

  /**
   * GET `…/chamadas/{chamadaId}/produtos/{produtoId}/resultado-preliminar` — a conferência da
   * chamada como está agora, para quem vai publicar o resultado dela.
   */
  obterConferenciaDaChamada(
    chamada: ChamadaDoResultado,
  ): Observable<ApiResult<ConferenciaDoResultadoPreliminar>> {
    return this.http.get<ApiResult<ConferenciaDoResultadoPreliminar>>(
      rotaDoResultado(this.basePath, chamada),
      { context: withVendorMime('resultado-preliminar-da-chamada', 1) },
    );
  }

  /**
   * POST `…/produtos-previstos/{produtoId}/chamadas/{chamadaId}/publicacoes` — publica o resultado
   * preliminar de uma chamada, com o texto do ato e os assinados da lista fechada. Responde 201; as
   * recusas chegam juntas em `errors`, como `ApiResult.fail`, e nada fica gravado.
   */
  publicarChamada(
    chamada: ChamadaDoResultado,
    request: PublicarResultadoDaChamadaRequest,
    context: HttpContext,
  ): Observable<ApiResult<AtoPublicadoDto>> {
    const { processoId, produtoId, chamadaId } = chamada;
    const item = ['produtos-previstos', produtoId, 'chamadas', chamadaId, 'publicacoes'];
    return this.http.post<ApiResult<AtoPublicadoDto>>(
      this.rotas.doProcesso(processoId, ...item),
      request,
      { context, headers: new HttpHeaders({ Accept: 'application/json' }) },
    );
  }

  /**
   * GET `/api/selecao/campos-divulgacao` — os campos que a política de divulgação pode tornar
   * públicos, com o nome para exibição. A política do certame cita os campos só pelo código.
   */
  listarCamposDivulgacao(): Observable<ApiResult<readonly CampoDivulgacaoDto[]>> {
    return this.http.get<ApiResult<readonly CampoDivulgacaoDto[]>>(
      this.rotas.doCatalogo('campos-divulgacao'),
      { context: withVendorMime('campo-divulgacao', 1) },
    );
  }

  /**
   * GET `/api/selecao/processos-seletivos/{id}/documentos-a-publicar/{docId}/acesso`
   * — pede o acesso de leitura a um documento confirmado, para conferir o PDF
   * anexado.
   *
   * A URL vem assinada e com validade curta, e é emitida a cada chamada: o
   * servidor não a distribui na listagem justamente para que o prazo comece
   * quando o acesso é pedido. Pelo mesmo motivo ela não é guardada aqui — quem
   * a tem abre o arquivo sem passar por autorização de novo.
   */
  obterAcessoDocumentoAPublicar(
    processoSeletivoId: string,
    documentoAPublicarId: string,
  ): Observable<ApiResult<AcessoDocumentoAPublicarDto>> {
    return this.http.get<ApiResult<AcessoDocumentoAPublicarDto>>(
      this.rotas.doProcesso(
        processoSeletivoId,
        'documentos-a-publicar',
        documentoAPublicarId,
        'acesso',
      ),
      { context: withVendorMime('acesso-documento-a-publicar', 1) },
    );
  }

  /**
   * POST `/api/selecao/processos-seletivos/{id}/documentos-a-publicar` — primeiro
   * dos três passos do envio de um documento a publicar: cria o registro
   * pendente com o nome do arquivo e o tipo de mídia declarados e devolve a
   * URL pré-assinada de PUT, o content type que a assinatura exige e o
   * instante em que ela expira.
   */
  iniciarEnvioDocumentoAPublicar(
    processoSeletivoId: string,
    request: IniciarEnvioDoDocumentoAPublicarRequest,
    context: HttpContext,
  ): Observable<ApiResult<IniciarEnvioDoDocumentoAPublicarDto>> {
    return this.http.post<ApiResult<IniciarEnvioDoDocumentoAPublicarDto>>(
      this.rotas.doProcesso(processoSeletivoId, 'documentos-a-publicar'),
      request,
      { context, headers: new HttpHeaders({ Accept: 'application/json' }) },
    );
  }

  /** Confirma o objeto enviado para que a API inicie sua verificação. */
  confirmarEnvioDocumentoAPublicar(
    processoSeletivoId: string,
    documentoAPublicarId: string,
    etag: string,
    context: HttpContext,
  ): Observable<ApiResult<DocumentoAPublicarDto>> {
    const caminho = ['documentos-a-publicar', documentoAPublicarId, 'confirmacao'];
    const url = this.rotas.doProcesso(processoSeletivoId, ...caminho);
    const headers = new HttpHeaders({ Accept: 'application/json' });
    return this.http.post<ApiResult<DocumentoAPublicarDto>>(url, { etag }, { context, headers });
  }
}
