import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  withVendorMime,
  type ApiResult,
} from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import type {
  LinksDaSessaoDto,
  PedidoDeAgendamentoDto,
  PedidoDeAlteracaoDto,
  PedidoDeInclusaoDto,
  PedidoDePresencasDto,
  SessaoGravadaDto,
} from './sessoes-da-banca.contrato';
import { SELECAO_BASE_PATH } from './tokens';

/** A sessão a mudar e a versão que a pessoa viu, que vai no `If-Match`. */
export interface SessaoNaVersao {
  readonly id: string;
  readonly versaoDaSessao: number;
}

/** O que a agenda das sessões pede fora das listas. */
@Injectable({ providedIn: 'root' })
export class SessoesDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** Os endereços das salas de uma sessão; o servidor registra cada pedido como um acesso. */
  links(local: LocalDaBancaDeAvaliacao, sessaoId: string): Observable<ApiResult<LinksDaSessaoDto>> {
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, 'sessoes', sessaoId, 'links');
    return this.http.get<ApiResult<LinksDaSessaoDto>>(url, {
      context: withVendorMime(
        'links-da-sessao-da-banca',
        1,
        comRecusaDePermissaoTratadaNaChamada(),
      ),
    });
  }

  /** O `contexto` leva a chave de idempotência do envio. */
  agendar(
    local: LocalDaBancaDeAvaliacao,
    pedido: PedidoDeAgendamentoDto,
    contexto: HttpContext,
  ): Observable<ApiResult<SessaoGravadaDto>> {
    return this.http.post<ApiResult<SessaoGravadaDto>>(
      rotaDaBancaDeAvaliacao(this.basePath, local, 'sessoes'),
      pedido,
      { context: contextoDaGravacao(contexto) },
    );
  }

  incluir(
    local: LocalDaBancaDeAvaliacao,
    sessao: SessaoNaVersao,
    pedido: PedidoDeInclusaoDto,
    contexto: HttpContext,
  ): Observable<ApiResult<SessaoGravadaDto>> {
    const url = this.rotaDaSessao(local, sessao, 'participantes');
    return this.gravarNaSessao(url, sessao, pedido, contexto);
  }

  alterar(
    local: LocalDaBancaDeAvaliacao,
    sessao: SessaoNaVersao,
    pedido: PedidoDeAlteracaoDto,
    contexto: HttpContext,
  ): Observable<ApiResult<SessaoGravadaDto>> {
    const url = this.rotaDaSessao(local, sessao, 'alteracoes');
    return this.gravarNaSessao(url, sessao, pedido, contexto);
  }

  registrarPresencas(
    local: LocalDaBancaDeAvaliacao,
    sessao: SessaoNaVersao,
    pedido: PedidoDePresencasDto,
    contexto: HttpContext,
  ): Observable<ApiResult<SessaoGravadaDto>> {
    const url = this.rotaDaSessao(local, sessao, 'presencas');
    return this.gravarNaSessao(url, sessao, pedido, contexto);
  }

  private rotaDaSessao(
    local: LocalDaBancaDeAvaliacao,
    { id }: SessaoNaVersao,
    acao: string,
  ): string {
    return rotaDaBancaDeAvaliacao(this.basePath, local, 'sessoes', id, acao);
  }

  /** A versão que a pessoa viu vai no `If-Match`: a API recusa a gravação sobre outra. */
  private gravarNaSessao(
    url: string,
    { versaoDaSessao }: SessaoNaVersao,
    pedido: unknown,
    contexto: HttpContext,
  ): Observable<ApiResult<SessaoGravadaDto>> {
    return this.http.post<ApiResult<SessaoGravadaDto>>(url, pedido, {
      context: contextoDaGravacao(contexto),
      headers: { 'If-Match': `"${versaoDaSessao}"` },
    });
  }
}

function contextoDaGravacao(contexto: HttpContext): HttpContext {
  return withVendorMime('sessao-da-banca-gravada', 1, contexto);
}
