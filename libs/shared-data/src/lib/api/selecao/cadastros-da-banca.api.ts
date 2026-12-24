import { HttpClient, HttpParams, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  withVendorMime,
  type ApiResult,
} from '@uniplus/shared-core/http';
import type { FormaDeEntregaDoArquivo } from './cadastro-aberto.contrato';
import type { AcessoArquivoDoCandidatoDto } from './inscricoes.contrato';
import type {
  CadastroAssumidoDto,
  CadastrosAtribuidosDto,
  LocalDaBancaDeAvaliacao,
  PedidoDeAtribuicaoDeCadastrosDto,
} from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import { SELECAO_BASE_PATH } from './tokens';

export interface PedidoDeAcessoAoArquivo {
  readonly avaliacaoId: string;
  readonly arquivoId: string;
  readonly forma: FormaDeEntregaDoArquivo;
}

@Injectable({ providedIn: 'root' })
export class CadastrosDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** POST sem corpo; o `contexto` leva a chave de idempotência do envio. */
  assumir(
    local: LocalDaBancaDeAvaliacao,
    avaliacaoId: string,
    contexto: HttpContext,
  ): Observable<ApiResult<CadastroAssumidoDto>> {
    const rota = ['avaliacoes', avaliacaoId, 'assuncao'];
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, ...rota);
    return this.http.post<ApiResult<CadastroAssumidoDto>>(url, null, {
      context: withVendorMime('cadastro-assumido', 1, contexto),
    });
  }

  /**
   * O endereço de curta validade de um arquivo do cadastro, pedido a cada abertura; o acesso fica
   * registrado na API.
   */
  obterAcessoAoArquivo(
    local: LocalDaBancaDeAvaliacao,
    { avaliacaoId, arquivoId, forma }: PedidoDeAcessoAoArquivo,
  ): Observable<ApiResult<AcessoArquivoDoCandidatoDto>> {
    const rota = ['avaliacoes', avaliacaoId, 'arquivos', arquivoId, 'acesso'];
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, ...rota);
    return this.http.get<ApiResult<AcessoArquivoDoCandidatoDto>>(url, {
      params: new HttpParams().set('forma', forma),
      context: withVendorMime(
        'acesso-arquivo-da-avaliacao',
        1,
        comRecusaDePermissaoTratadaNaChamada(),
      ),
    });
  }

  /** Atribui ou redistribui; grava todos os cadastros do pedido ou nenhum. */
  atribuir(
    local: LocalDaBancaDeAvaliacao,
    pedido: PedidoDeAtribuicaoDeCadastrosDto,
    contexto: HttpContext,
  ): Observable<ApiResult<CadastrosAtribuidosDto>> {
    const url = rotaDaBancaDeAvaliacao(this.basePath, local, 'atribuicoes');
    return this.http.post<ApiResult<CadastrosAtribuidosDto>>(url, pedido, {
      context: withVendorMime('cadastros-atribuidos', 1, contexto),
    });
  }
}
