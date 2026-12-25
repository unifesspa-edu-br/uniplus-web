import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResult,
  comRecusaDePermissaoTratadaNaChamada,
  comTotalNaPrimeiraPagina,
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';
import type {
  ConsultaDosConvocados,
  ConvocadoDaAvaliacaoBiopsicossocialDto,
  LocalDosConvocados,
} from './convocados-da-avaliacao-biopsicossocial.contrato';
import { DOS_CONVOCADOS } from './convocados-da-avaliacao-biopsicossocial.request';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

function opcoesDaConsulta(janela: JanelaDaPagina) {
  const params = janelaDaPagina(new HttpParams(), janela);
  const contexto = comRecusaDePermissaoTratadaNaChamada();
  return {
    params: comTotalNaPrimeiraPagina(params),
    context: withVendorMime('convocado-da-avaliacao-biopsicossocial', 1, contexto),
  };
}

/** Cliente da consulta dos convocados para a avaliação biopsicossocial. */
@Injectable({ providedIn: 'root' })
export class ConvocadosDaAvaliacaoBiopsicossocialApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /**
   * POST `…/chamadas/{id}/convocados-…/consulta` — só lê; é um POST para o nome buscado não entrar no
   * endereço. O total só se pede na primeira página.
   */
  consultar(
    { processoId, chamadaId }: LocalDosConvocados,
    consulta: ConsultaDosConvocados,
    janela: JanelaDaPagina,
  ): Observable<ApiResult<readonly ConvocadoDaAvaliacaoBiopsicossocialDto[]>> {
    const daChamada = ['chamadas', chamadaId, DOS_CONVOCADOS, 'consulta'];
    return this.http.post<ApiResult<readonly ConvocadoDaAvaliacaoBiopsicossocialDto[]>>(
      this.rotas.doProcesso(processoId, ...daChamada),
      consulta,
      opcoesDaConsulta(janela),
    );
  }
}
