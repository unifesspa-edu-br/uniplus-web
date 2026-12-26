import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import type {
  BancaCadastradaCriadaDto,
  DadosDaBancaCadastrada,
  PedidoDosParametrosDaEntrevista,
  PedidoDeBancaCadastrada,
} from './cadastro-das-bancas.contrato';
import type { LocalDaBanca } from './composicao-das-bancas.contrato';
import { rotaDaBanca } from './rota-da-banca';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/**
 * Cliente do cadastro das bancas. Cadastrar e encerrar levam no contexto a chave de idempotência;
 * alterar devolve em `If-Match` a revisão lida.
 */
@Injectable({ providedIn: 'root' })
export class CadastroDasBancasApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /**
   * POST `…/bancas/{bancaDeclaradaId}/bancas-cadastradas` — cadastra mais uma banca da análise.
   * Em `analise`, `bancaId` é o da banca que o edital declara.
   */
  cadastrar(
    analise: LocalDaBanca,
    pedido: PedidoDeBancaCadastrada,
    context: HttpContext,
  ): Observable<ApiResult<BancaCadastradaCriadaDto>> {
    return this.http.post<ApiResult<BancaCadastradaCriadaDto>>(
      rotaDaBanca(this.rotas, analise, 'bancas-cadastradas'),
      pedido,
      { context: withVendorMime('banca-cadastrada', 1, context) },
    );
  }

  /** PUT `…/bancas/{bancaId}/cadastro` — substitui o nome, o local e os períodos da banca. */
  alterar(
    banca: LocalDaBanca,
    dados: DadosDaBancaCadastrada,
    revisao: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(rotaDaBanca(this.rotas, banca, 'cadastro'), dados, {
      context: withVendorMime('cadastro-da-banca', 1, context),
      headers: new HttpHeaders({ 'If-Match': revisao }),
    });
  }

  /** PUT `…/bancas/{bancaDeclaradaId}/parametros-da-entrevista` — vale para a análise inteira. */
  definirParametrosDaEntrevista(
    analise: LocalDaBanca,
    pedido: PedidoDosParametrosDaEntrevista,
    revisao: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    const rota = rotaDaBanca(this.rotas, analise, 'parametros-da-entrevista');
    return this.http.put<ApiResult<void>>(rota, pedido, {
      context: withVendorMime('parametros-da-entrevista', 1, context),
      headers: new HttpHeaders({ 'If-Match': revisao }),
    });
  }

  /**
   * PUT `…/bancas/{bancaDeclaradaId}/lista-de-conferencia` — a lista que todas as bancas da análise
   * passam a usar. A rota não leva `Idempotency-Key`: escolher de novo a mesma lista não cria outra
   * escolha.
   */
  escolherListaDeConferencia(
    analise: LocalDaBanca,
    listaDeConferenciaId: string,
    revisao: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    const semChave = context.set(IDEMPOTENCY_KEY_TOKEN, null);
    const opcoes = {
      headers: new HttpHeaders({ 'If-Match': revisao }),
      context: withVendorMime('lista-de-conferencia-da-analise', 1, semChave),
    };
    const rota = rotaDaBanca(this.rotas, analise, 'lista-de-conferencia');
    return this.http.put<ApiResult<void>>(rota, { listaDeConferenciaId }, opcoes);
  }

  /** POST `…/bancas/{bancaId}/encerramento` — encerra a banca que não tem pendência. */
  encerrar(banca: LocalDaBanca, context: HttpContext): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(rotaDaBanca(this.rotas, banca, 'encerramento'), null, {
      context: withVendorMime('encerramento-da-banca', 1, context),
    });
  }
}
