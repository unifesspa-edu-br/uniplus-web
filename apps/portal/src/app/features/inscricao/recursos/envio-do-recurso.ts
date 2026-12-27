import { type HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { type ApiResult, EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  type IdentificacaoDoRecurso,
  type DecisaoContestadaDto,
  type ReciboDoRecursoDto,
  type RecursoRequest,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';
import type { Observable } from 'rxjs';
import { type PreenchimentoDoRecurso, corpoDoRecurso } from './corpo-do-recurso';
import { decisoesDoEnvio, nomeDaDecisao } from './decisoes-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import {
  type ConteudoEnviado,
  RECUSAS_POR_VERSAO_ANTERIOR,
  type RecusasDoRecurso,
  recusasDoRecurso,
} from './recusas-do-recurso';

interface PedidoDeRecurso {
  readonly identificacao: IdentificacaoDoRecurso;
  readonly corpo: RecursoRequest;
  readonly eTag: string | null;
  readonly enviado: ConteudoEnviado;
}

@Injectable()
export class EnvioDoRecurso {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly leitura = inject(LeituraDoRecurso);
  private readonly envio = new EnvioComDesfecho<PedidoDeRecurso, ReciboDoRecursoDto>({
    chamar: (pedido, contexto) => this.chamar(pedido, contexto),
    identificar: () => 'recurso',
    conteudoDaChave: ({ identificacao, corpo, eTag }) => [identificacao, corpo, eTag],
  });
  readonly enviando = this.envio.enviando;
  readonly edicaoBloqueada = this.envio.semDesfecho;
  readonly semConfirmacao = computed(() => this.envio.semDesfecho());
  readonly recibo = this.envio.resposta;
  readonly recusas = signal<RecusasDoRecurso | null>(null);
  readonly conflito = signal(false);
  readonly falhaDaLeitura = signal(false);
  readonly relendo = signal(false);

  async enviar(preenchimento: PreenchimentoDoRecurso): Promise<void> {
    if (this.edicaoBloqueada() || this.conflito() || this.recibo()) return;
    const pedido = this.montarPedido(preenchimento);
    if (pedido) await this.transmitir(pedido);
  }

  async repetir(): Promise<void> {
    const pedido =
      this.envio.semConfirmacao() ?? (this.envio.semDesfecho() ? this.envio.enviado() : null);
    if (pedido && !this.enviando()) await this.transmitir(pedido);
  }

  async carregarUltimaVersao(): Promise<boolean> {
    if (!this.conflito() || this.edicaoBloqueada() || this.relendo()) return false;
    this.relendo.set(true);
    try {
      const lida = await this.leitura.relerGravado();
      this.falhaDaLeitura.set(!lida);
      if (lida) this.conflito.set(false);
      return lida;
    } finally {
      this.relendo.set(false);
    }
  }

  private montarPedido(preenchimento: PreenchimentoDoRecurso): PedidoDeRecurso | null {
    const identificacao = this.leitura.identificacao();
    const formulario = this.leitura.partida()?.formulario;
    if (!identificacao || !formulario || this.leitura.modo() === 'soLeitura') return null;
    return {
      identificacao,
      eTag: this.leitura.eTag(),
      ...this.conteudoEnviado(formulario, preenchimento),
    };
  }

  private conteudoEnviado(
    formulario: ConteudoEnviado['formulario'],
    preenchimento: PreenchimentoDoRecurso,
  ): Pick<PedidoDeRecurso, 'corpo' | 'enviado'> {
    const decisoes = decisoesDoEnvio(
      this.leitura.contestadasNoGravado(),
      this.leitura.decisoesMarcaveis(),
      preenchimento.decisoesMarcadas,
    );
    return {
      corpo: corpoDoRecurso(formulario, preenchimento, decisoes),
      enviado: this.localizarRecusas(formulario, preenchimento, decisoes),
    };
  }

  private localizarRecusas(
    formulario: ConteudoEnviado['formulario'],
    preenchimento: PreenchimentoDoRecurso,
    decisoes: readonly DecisaoContestadaDto[],
  ): ConteudoEnviado {
    return {
      formulario,
      simulacao: preenchimento.simulacao,
      nomesDasDecisoes: decisoes.map((d) => nomeDaDecisao(this.leitura.decisoesContestaveis(), d)),
      documentosNaoAceitos: this.leitura.documentos()?.documentosNaoAceitos ?? [],
      documentosAceitos: this.leitura.documentos()?.documentosAceitos ?? [],
    };
  }

  private async transmitir(pedido: PedidoDeRecurso): Promise<void> {
    this.recusas.set(null);
    const desfecho = await this.envio.enviar(pedido);
    const problema = this.envio.recusa()?.problema;
    if (desfecho !== 'recusado' || !problema) return;
    const recusas = recusasDoRecurso(problema, pedido.enviado);
    this.recusas.set(recusas);
    if (problema.status === 412 || RECUSAS_POR_VERSAO_ANTERIOR.has(problema.code))
      this.conflito.set(true);
    if (recusas.foraDoPrazo) this.leitura.encerrarPrazo();
  }

  private chamar(
    pedido: PedidoDeRecurso,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDoRecursoDto>> {
    return pedido.eTag === null
      ? this.api.apresentar(pedido.identificacao, pedido.corpo, contexto)
      : this.api.alterar(pedido.identificacao, pedido.corpo, pedido.eTag, contexto);
  }
}
