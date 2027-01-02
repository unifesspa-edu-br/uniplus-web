import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { withVendorMime, type ApiResult } from '@uniplus/shared-core/http';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import {
  enviarComandoSobreOCadastro,
  type ComandoSobreOCadastro,
  type DestinoDoComando,
} from './comando-sobre-o-cadastro';
import { SELECAO_BASE_PATH } from './tokens';
import type {
  ParecerDaVotacaoRegistradoDto,
  PedidoDeEncerramentoDto,
  PedidoDeParecerDaVotacaoDto,
  PedidoDeVotoDto,
  VotacaoEncerradaDto,
  VotoRegistradoDto,
} from './votacao-da-banca.contrato';

const VOTO: DestinoDoComando = { rota: ['votos'], resposta: 'voto-da-avaliacao' };
const PARECER: DestinoDoComando = {
  rota: ['pareceres-da-votacao'],
  resposta: 'parecer-da-votacao',
};

/** Os atos da banca que decide por votação. O `contexto` leva a chave de idempotência do envio. */
@Injectable({ providedIn: 'root' })
export class VotacaoDaBancaApi {
  private readonly cliente = { http: inject(HttpClient), basePath: inject(SELECAO_BASE_PATH) };

  votar(
    comando: ComandoSobreOCadastro<PedidoDeVotoDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<VotoRegistradoDto>> {
    return enviarComandoSobreOCadastro(this.cliente, comando, VOTO, contexto);
  }

  /** Contar os votos não grava sobre o que a pessoa via no cadastro: vai sem a versão dele. */
  encerrar(
    { local, avaliacaoId, pedido }: Omit<ComandoSobreOCadastro<PedidoDeEncerramentoDto>, 'etag'>,
    contexto: HttpContext,
  ): Observable<ApiResult<VotacaoEncerradaDto>> {
    const rota = ['avaliacoes', avaliacaoId, 'encerramentos'];
    const url = rotaDaBancaDeAvaliacao(this.cliente.basePath, local, ...rota);
    return this.cliente.http.post<ApiResult<VotacaoEncerradaDto>>(url, pedido, {
      context: withVendorMime('encerramento-da-votacao', 1, contexto),
    });
  }

  registrarParecer(
    comando: ComandoSobreOCadastro<PedidoDeParecerDaVotacaoDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<ParecerDaVotacaoRegistradoDto>> {
    return enviarComandoSobreOCadastro(this.cliente, comando, PARECER, contexto);
  }
}
