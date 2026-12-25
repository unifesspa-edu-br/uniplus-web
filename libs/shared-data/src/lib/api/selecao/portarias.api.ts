import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResult,
  comRecusaDePermissaoTratadaNaChamada,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN, idempotencyKey } from '@uniplus/shared-core/idempotency';

import type {
  AcessoAoTermoDto,
  ContaParaPortariaDto,
  DetalheDaPortariaDto,
  EnvioDoTermoDto,
  LocalDaPessoaDaPortaria,
  LocalDaPortaria,
  PedidoDeContato,
  PedidoDePessoaDaPortaria,
  PedidoDePortaria,
  PessoaIncluidaDto,
  PortariaCriadaDto,
  TermoEnviadoDaPessoa,
} from './portarias.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/**
 * Cliente das portarias de designação das bancas. Todo POST leva chave de idempotência; a dos
 * comandos vem no contexto, para a repetição de um envio sem resposta usar a mesma.
 */
@Injectable({ providedIn: 'root' })
export class PortariasApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  cadastrar(
    processoId: string,
    pedido: PedidoDePortaria,
    context: HttpContext,
  ): Observable<ApiResult<PortariaCriadaDto>> {
    return this.http.post<ApiResult<PortariaCriadaDto>>(
      this.rotas.doProcesso(processoId, 'portarias'),
      pedido,
      { context: withVendorMime('portaria-de-designacao', 1, context) },
    );
  }

  /** A portaria e o `ETag` que a correção dela manda em `If-Match`; a API registra quem leu. */
  obter(portaria: LocalDaPortaria): Observable<ApiResult<DetalheDaPortariaDto>> {
    const contexto = comRecusaDePermissaoTratadaNaChamada();
    return this.http.get<ApiResult<DetalheDaPortariaDto>>(this.rotaDaPortaria(portaria), {
      context: withVendorMime('portaria-de-designacao', 1, contexto),
    });
  }

  /** Substitui número, data e análises: a lista de análises vai inteira. */
  corrigir(
    portaria: LocalDaPortaria,
    pedido: PedidoDePortaria,
    revisao: string,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.rotaDaPortaria(portaria), pedido, {
      headers: new HttpHeaders({ 'If-Match': revisao }),
      context: withVendorMime('portaria-de-designacao', 1, context),
    });
  }

  /** Consultar não muda nada: cada consulta leva uma chave nova. O CPF vai só no corpo. */
  consultarConta(
    portaria: LocalDaPortaria,
    cpf: string,
    context: HttpContext,
  ): Observable<ApiResult<ContaParaPortariaDto>> {
    const comChave = context.set(IDEMPOTENCY_KEY_TOKEN, idempotencyKey.create());
    return this.http.post<ApiResult<ContaParaPortariaDto>>(
      this.rotaDa(portaria, 'consulta-de-conta'),
      { cpf },
      { context: withVendorMime('conta-para-portaria', 1, comChave) },
    );
  }

  /** Pede o endereço que vai receber o PDF do termo. */
  iniciarTermo(
    portaria: LocalDaPortaria,
    tamanhoBytes: number,
    context: HttpContext,
  ): Observable<ApiResult<EnvioDoTermoDto>> {
    return this.http.post<ApiResult<EnvioDoTermoDto>>(
      this.rotaDa(portaria, 'termos'),
      { tamanhoBytes },
      { context: withVendorMime('envio-do-termo-da-banca', 1, context) },
    );
  }

  incluirPessoa(
    portaria: LocalDaPortaria,
    pedido: PedidoDePessoaDaPortaria,
    context: HttpContext,
  ): Observable<ApiResult<PessoaIncluidaDto>> {
    return this.http.post<ApiResult<PessoaIncluidaDto>>(this.rotaDa(portaria, 'pessoas'), pedido, {
      context: withVendorMime('pessoa-da-portaria', 1, context),
    });
  }

  /** O contato vale para todas as portarias da pessoa no processo. */
  alterarContato(
    pessoa: LocalDaPessoaDaPortaria,
    pedido: PedidoDeContato,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.rotaDaPessoa(pessoa, 'contato'), pedido, {
      context,
    });
  }

  /** A API registra quem pediu o PDF. */
  acessoAoTermo(
    pessoa: LocalDaPessoaDaPortaria,
    context: HttpContext,
  ): Observable<ApiResult<AcessoAoTermoDto>> {
    return this.http.get<ApiResult<AcessoAoTermoDto>>(this.rotaDaPessoa(pessoa, 'termo'), {
      context: withVendorMime('termo-da-banca', 1, context),
    });
  }

  /** Só para quem está sem termo ou teve o anterior recusado. */
  substituirTermo(
    pessoa: LocalDaPessoaDaPortaria,
    termo: TermoEnviadoDaPessoa,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.rotaDaPessoa(pessoa, 'termo'), termo, { context });
  }

  /** Com banca em aberto a API recusa e diz quais são. */
  retirarPessoa(
    pessoa: LocalDaPessoaDaPortaria,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.rotaDaPessoa(pessoa), { context });
  }

  private rotaDaPortaria({ processoId, portariaId }: LocalDaPortaria): string {
    return this.rotas.doProcesso(processoId, 'portarias', portariaId);
  }

  private rotaDaPessoa(
    { processoId, portariaId, pessoaId }: LocalDaPessoaDaPortaria,
    ...final: readonly string[]
  ): string {
    return this.rotas.doProcesso(
      processoId,
      'portarias',
      portariaId,
      'pessoas',
      pessoaId,
      ...final,
    );
  }

  private rotaDa({ processoId, portariaId }: LocalDaPortaria, final: string): string {
    return this.rotas.doProcesso(processoId, 'portarias', portariaId, final);
  }
}
