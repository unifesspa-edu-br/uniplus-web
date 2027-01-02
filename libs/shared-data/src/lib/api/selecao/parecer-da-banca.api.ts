import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  enviarComandoSobreOCadastro,
  type ComandoSobreOCadastro,
  type DestinoDoComando,
} from './comando-sobre-o-cadastro';
import type {
  ComandoSobreAPreAnalise,
  DevolucaoRegistradaDto,
  ParecerRegistradoDto,
  PedidoDeDevolucaoDaPreAnaliseDto,
  PedidoDeDevolucaoDto,
  PedidoDeParecerDto,
  PreAnaliseDevolvidaDto,
} from './parecer-da-banca.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const PARECER: DestinoDoComando = { rota: ['pareceres'], resposta: 'parecer-da-banca' };
const DEVOLUCAO: DestinoDoComando = { rota: ['devolucoes'], resposta: 'devolucao-da-avaliacao' };

function devolucaoDaPreAnalise(preAnaliseId: string): DestinoDoComando {
  const rota = ['pre-analises', preAnaliseId, 'devolucoes'];
  return { rota, resposta: 'devolucao-da-pre-analise' };
}

@Injectable({ providedIn: 'root' })
export class ParecerDaBancaApi {
  private readonly cliente = { http: inject(HttpClient), basePath: inject(SELECAO_BASE_PATH) };

  /** O `contexto` leva a chave de idempotência do envio. */
  registrar(
    comando: ComandoSobreOCadastro<PedidoDeParecerDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<ParecerRegistradoDto>> {
    return enviarComandoSobreOCadastro(this.cliente, comando, PARECER, contexto);
  }

  /** Devolve o cadastro para nova análise; só quem conduz a banca. */
  devolver(
    comando: ComandoSobreOCadastro<PedidoDeDevolucaoDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<DevolucaoRegistradaDto>> {
    return enviarComandoSobreOCadastro(this.cliente, comando, DEVOLUCAO, contexto);
  }

  /** Devolve a pré-análise concluída a quem a fez; só quem conduz a banca de análise. */
  devolverPreAnalise(
    comando: ComandoSobreAPreAnalise<PedidoDeDevolucaoDaPreAnaliseDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<PreAnaliseDevolvidaDto>> {
    const destino = devolucaoDaPreAnalise(comando.preAnaliseId);
    return enviarComandoSobreOCadastro(this.cliente, comando, destino, contexto);
  }
}
