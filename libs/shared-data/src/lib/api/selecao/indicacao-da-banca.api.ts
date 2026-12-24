import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResult,
  comRecusaDePermissaoTratadaNaChamada,
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';
import type {
  ConsultaDasConvocacoes,
  ConvocacaoDaAnaliseDto,
  IndicacaoRegistradaDto,
  LocalDaChamada,
  PedidoDeIndicacao,
} from './indicacao-da-banca.contrato';
import { DA_RELACAO, rotaDaChamada } from './indicacao-da-banca.request';
import type { LocalDaFase } from './modo-de-distribuicao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/** Cliente da relação das pessoas da análise e da indicação da banca pela unidade. */
@Injectable({ providedIn: 'root' })
export class IndicacaoDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /**
   * POST `…/convocacoes-da-analise/consulta` — todas as pessoas da análise, de todas as chamadas da
   * fase. Só lê; é um POST para o nome buscado não entrar no endereço. O total só se pede na
   * primeira página: a contagem confere todas as pessoas.
   */
  consultarConvocacoes(
    { processoId, faseId }: LocalDaFase,
    consulta: ConsultaDasConvocacoes,
    janela: JanelaDaPagina,
  ): Observable<ApiResult<readonly ConvocacaoDaAnaliseDto[]>> {
    const params = janelaDaPagina(new HttpParams(), janela);
    const daFase = ['fases', faseId, DA_RELACAO, 'consulta'];
    const url = rotasDoProcesso(this.basePath).doProcesso(processoId, ...daFase);
    return this.http.post<ApiResult<readonly ConvocacaoDaAnaliseDto[]>>(url, consulta, {
      params: params.has('cursor') ? params : params.set('include_total', true),
      context: withVendorMime('convocacao-da-analise', 1, comRecusaDePermissaoTratadaNaChamada()),
    });
  }

  /** POST `…/indicacoes-de-banca` — todas as pessoas do pedido ou nenhuma. */
  indicar(
    local: LocalDaChamada,
    pedido: PedidoDeIndicacao,
    contexto: HttpContext,
  ): Observable<ApiResult<IndicacaoRegistradaDto>> {
    return this.http.post<ApiResult<IndicacaoRegistradaDto>>(
      rotaDaChamada(this.basePath, local, 'indicacoes-de-banca'),
      pedido,
      { context: withVendorMime('indicacao-de-banca', 1, contexto) },
    );
  }
}
