import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { withVendorMime, type ApiResult } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';
import type {
  LocalDoJulgamentoDeRecurso,
  PedidoDeDecisaoDoJulgamento,
  PedidoDeAtribuicaoDoRecurso,
  PedidoDePropostaDoJulgamento,
  PedidoDeDevolucaoDaProposta,
  PedidoDeVotoNoJulgamento,
  ReciboDaPropostaDoJulgamento,
  ReciboDaDecisaoDoJulgamento,
  ReciboDaDevolucaoDaProposta,
  ReciboDoEncerramentoDaVotacao,
  ReciboDaAtribuicaoDoRecurso,
  ReciboDaAssuncaoDoRecurso,
  ReciboDoVotoNoJulgamento,
} from './julgamento-do-recurso.contrato';
import { rotaDosJulgamentosDeRecurso } from './julgamento-do-recurso.request';
import { SELECAO_BASE_PATH } from './tokens';

export interface PropostaNoJulgamento {
  readonly julgamentoId: string;
  readonly propostaId: string;
}

@Injectable({ providedIn: 'root' })
export class JulgamentoDoRecursoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  assumir(
    local: LocalDoJulgamentoDeRecurso,
    julgamentoId: string,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDaAssuncaoDoRecurso>> {
    const url = rotaDosJulgamentosDeRecurso(this.basePath, local, julgamentoId, 'assuncao');
    return this.http.post<ApiResult<ReciboDaAssuncaoDoRecurso>>(url, null, {
      context: withVendorMime('recibo-da-assuncao-do-recurso', 1, contexto),
    });
  }

  atribuir(
    local: LocalDoJulgamentoDeRecurso,
    julgamentoId: string,
    pedido: PedidoDeAtribuicaoDoRecurso,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDaAtribuicaoDoRecurso>> {
    const url = rotaDosJulgamentosDeRecurso(this.basePath, local, julgamentoId, 'atribuicoes');
    return this.http.post<ApiResult<ReciboDaAtribuicaoDoRecurso>>(url, pedido, {
      context: withVendorMime('recibo-da-atribuicao-do-recurso', 1, contexto),
    });
  }

  propor(
    local: LocalDoJulgamentoDeRecurso,
    julgamentoId: string,
    contexto: HttpContext,
    pedido: PedidoDePropostaDoJulgamento = {},
  ): Observable<ApiResult<ReciboDaPropostaDoJulgamento>> {
    const url = rotaDosJulgamentosDeRecurso(this.basePath, local, julgamentoId, 'propostas');
    return this.http.post<ApiResult<ReciboDaPropostaDoJulgamento>>(url, pedido, {
      context: withVendorMime('recibo-da-proposta-do-julgamento', 1, contexto),
    });
  }

  votar(
    local: LocalDoJulgamentoDeRecurso,
    proposta: PropostaNoJulgamento,
    pedido: PedidoDeVotoNoJulgamento,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDoVotoNoJulgamento>> {
    const url = this.rotaDaProposta(local, proposta, 'votos');
    return this.http.post<ApiResult<ReciboDoVotoNoJulgamento>>(url, pedido, {
      context: withVendorMime('recibo-do-voto', 1, contexto),
    });
  }

  encerrar(
    local: LocalDoJulgamentoDeRecurso,
    proposta: PropostaNoJulgamento,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDoEncerramentoDaVotacao>> {
    const url = this.rotaDaProposta(local, proposta, 'encerramento');
    return this.http.post<ApiResult<ReciboDoEncerramentoDaVotacao>>(url, null, {
      context: withVendorMime('recibo-do-encerramento-da-votacao', 1, contexto),
    });
  }

  devolver(
    local: LocalDoJulgamentoDeRecurso,
    proposta: PropostaNoJulgamento,
    pedido: PedidoDeDevolucaoDaProposta,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDaDevolucaoDaProposta>> {
    const url = this.rotaDaProposta(local, proposta, 'devolucao');
    return this.http.post<ApiResult<ReciboDaDevolucaoDaProposta>>(url, pedido, {
      context: withVendorMime('recibo-da-devolucao-da-proposta', 1, contexto),
    });
  }

  decidir(
    local: LocalDoJulgamentoDeRecurso,
    julgamentoId: string,
    pedido: PedidoDeDecisaoDoJulgamento,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDaDecisaoDoJulgamento>> {
    const url = rotaDosJulgamentosDeRecurso(this.basePath, local, julgamentoId, 'decisao');
    return this.http.post<ApiResult<ReciboDaDecisaoDoJulgamento>>(url, pedido, {
      context: withVendorMime('recibo-da-decisao-do-recurso', 1, contexto),
    });
  }

  private rotaDaProposta(
    local: LocalDoJulgamentoDeRecurso,
    proposta: PropostaNoJulgamento,
    acao: string,
  ): string {
    return rotaDosJulgamentosDeRecurso(
      this.basePath,
      local,
      proposta.julgamentoId,
      'propostas',
      proposta.propostaId,
      acao,
    );
  }
}
