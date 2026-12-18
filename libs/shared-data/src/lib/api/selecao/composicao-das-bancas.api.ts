import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  ComposicaoDaBancaDto,
  ContaEncontradaDto,
  LocalDaBanca,
  PedidoDeConfirmacaoDaComposicao,
  PedidoDeConsultaDeConta,
  PedidoDeIntegrante,
  PedidoDeSubstituicao,
} from './composicao-das-bancas.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

const ACEITA_JSON = new HttpHeaders({ Accept: 'application/json' });

/**
 * Cliente da composição de uma banca do processo publicado: ler quem a integra, montar, confirmar
 * com a portaria, revogar e registrar a substituição da presidência.
 *
 * Os comandos que criam ou mudam a composição recebem o contexto com a chave de idempotência; só a
 * retirada de quem ainda está em montagem não a leva.
 */
@Injectable({ providedIn: 'root' })
export class ComposicaoDasBancasApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /**
   * GET `…/bancas/{bancaId}/composicao` — integrantes em qualquer estado e substituições. O
   * contexto opcional leva a marca de quem mostra a recusa de permissão na própria tela.
   */
  obterComposicao(
    local: LocalDaBanca,
    contexto?: HttpContext,
  ): Observable<ApiResult<ComposicaoDaBancaDto>> {
    return this.http.get<ApiResult<ComposicaoDaBancaDto>>(this.rotaDa(local, 'composicao'), {
      context: withVendorMime('composicao-da-banca', 1, contexto),
    });
  }

  /** POST `…/designacoes` — inclui uma pessoa em montagem e devolve o identificador da designação. */
  incluirIntegrante(
    local: LocalDaBanca,
    pedido: PedidoDeIntegrante,
    context: HttpContext,
  ): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.rotaDa(local, 'designacoes'), pedido, {
      context,
      headers: ACEITA_JSON,
    });
  }

  /**
   * POST `…/consulta-de-conta` — acha a conta da pessoa pelo CPF, pelo tipo de mídia da conta para
   * designação. Não é comando: não leva chave de idempotência, repetir não muda nada. O CPF vai só
   * no corpo, nunca na rota. O contexto leva a marca de quem mostra a recusa de permissão na
   * própria tela.
   */
  consultarContaPeloCpf(
    local: LocalDaBanca,
    pedido: PedidoDeConsultaDeConta,
    context: HttpContext,
  ): Observable<ApiResult<ContaEncontradaDto>> {
    return this.http.post<ApiResult<ContaEncontradaDto>>(
      this.rotaDa(local, 'consulta-de-conta'),
      pedido,
      { context: withVendorMime('conta-para-designacao', 1, context) },
    );
  }

  /**
   * DELETE `…/designacoes/{designacaoId}` — tira quem ainda está em montagem. O contexto opcional
   * leva a marca de quem mostra a recusa de permissão na própria tela.
   */
  retirarIntegrante(
    local: LocalDaBanca,
    designacaoId: string,
    context?: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.rotaDa(local, 'designacoes', designacaoId), {
      context,
    });
  }

  /** POST `…/designacoes/confirmacao` — designa todas as pessoas em montagem pela portaria. */
  confirmarComposicao(
    local: LocalDaBanca,
    pedido: PedidoDeConfirmacaoDaComposicao,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(
      this.rotaDa(local, 'designacoes', 'confirmacao'),
      pedido,
      {
        context,
        headers: ACEITA_JSON,
      },
    );
  }

  /** POST `…/designacoes/{designacaoId}/revogacao` — encerra uma designação já confirmada. */
  revogarDesignacao(
    local: LocalDaBanca,
    designacaoId: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(
      this.rotaDa(local, 'designacoes', designacaoId, 'revogacao'),
      null,
      { context, headers: ACEITA_JSON },
    );
  }

  /** POST `…/substituicoes` — registra quem substitui a presidência, por período e motivo. */
  registrarSubstituicao(
    local: LocalDaBanca,
    pedido: PedidoDeSubstituicao,
    context: HttpContext,
  ): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.rotaDa(local, 'substituicoes'), pedido, {
      context,
      headers: ACEITA_JSON,
    });
  }

  /** POST `…/substituicoes/{substituicaoId}/antecipacao-do-fim` — encerra a substituição agora. */
  anteciparFimDaSubstituicao(
    local: LocalDaBanca,
    substituicaoId: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(
      this.rotaDa(local, 'substituicoes', substituicaoId, 'antecipacao-do-fim'),
      null,
      { context, headers: ACEITA_JSON },
    );
  }

  private rotaDa(local: LocalDaBanca, ...final: readonly string[]): string {
    const daEtapa = local.etapaId === null ? [] : ['etapas', local.etapaId];
    return this.rotas.doProcesso(
      local.processoId,
      'fases',
      local.faseId,
      ...daEtapa,
      'bancas',
      local.bancaId,
      ...final,
    );
  }
}
