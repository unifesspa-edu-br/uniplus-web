import { Injectable, computed, inject, signal } from '@angular/core';
import {
  VotacaoDaBancaApi,
  type ComandoSobreOCadastro,
  type ParecerDaVotacaoRegistradoDto,
  type PedidoDeEncerramentoDto,
  type PedidoDeParecerDaVotacaoDto,
  type PedidoDeVotoDto,
  type VotacaoEncerradaDto,
  type VotoRegistradoDto,
} from '@uniplus/shared-data/selecao';

import { EnvioConferido } from '../../comum-das-bancas/envio-conferido';
import { recusaEncerraOAcesso } from '../cadastro/providencia-da-recusa';
import { PARECER_TALVEZ_REGISTRADO } from '../parecer/envio-do-parecer';
import { ENCERRAMENTO_TALVEZ_REGISTRADO, VOTO_TALVEZ_REGISTRADO } from './textos-da-votacao';

export type VotoAEnviar = ComandoSobreOCadastro<PedidoDeVotoDto>;
export type EncerramentoAEnviar = Omit<ComandoSobreOCadastro<PedidoDeEncerramentoDto>, 'etag'>;
export type ParecerFinalAEnviar = ComandoSobreOCadastro<PedidoDeParecerDaVotacaoDto>;

/** Os envios da votação do cadastro em tela, que continuam com os formulários fora dela. */
@Injectable()
export class AtosDaVotacao {
  private readonly api = inject(VotacaoDaBancaApi);
  readonly voto = new EnvioConferido<VotoAEnviar, VotoRegistradoDto>({
    chamar: (comando, contexto) => this.api.votar(comando, contexto),
    identificar: () => 'voto',
    recusaEncerraOAcesso,
  });
  readonly encerramento = new EnvioConferido<EncerramentoAEnviar, VotacaoEncerradaDto>({
    chamar: (comando, contexto) => this.api.encerrar(comando, contexto),
    identificar: () => 'encerramento',
    recusaEncerraOAcesso,
  });
  readonly parecer = new EnvioConferido<ParecerFinalAEnviar, ParecerDaVotacaoRegistradoDto>({
    chamar: (comando, contexto) => this.api.registrarParecer(comando, contexto),
    identificar: () => 'parecer',
    recusaEncerraOAcesso,
  });
  private readonly todos = [this.voto, this.encerramento, this.parecer];
  private readonly descartadoSemDesfecho = signal(false);
  /** Algum ato pode ter sido gravado sem a tela saber. */
  readonly semDesfecho = computed(
    () => this.descartadoSemDesfecho() || this.todos.some((envio) => envio.podeTerSidoRegistrado()),
  );
  /** O que dizer, na saída, dos envios ainda sem resultado conhecido. */
  readonly talvezRegistrados = computed(() => {
    const porEnvio = [
      [this.voto, VOTO_TALVEZ_REGISTRADO],
      [this.encerramento, ENCERRAMENTO_TALVEZ_REGISTRADO],
      [this.parecer, PARECER_TALVEZ_REGISTRADO],
    ] as const;
    return porEnvio.filter(([envio]) => envio.emAndamento()).map(([, frase]) => frase);
  });

  descartar(): void {
    this.todos.forEach((envio) => envio.descartar());
    this.descartadoSemDesfecho.set(false);
  }

  /**
   * O acesso terminou: o envio em andamento ainda é esperado, o resto sai, e fica a dúvida sobre o
   * que não teve resposta.
   */
  encerrarAcesso(): void {
    const semDesfecho = this.semDesfecho();
    this.todos.forEach((envio) => envio.encerrarAcesso());
    this.descartadoSemDesfecho.set(semDesfecho);
  }

  /** A recusa de um ato sai da tela quando se envia outro; o que está sem resultado fica. */
  descartarAsRecusasAlemDe(enviado: object): void {
    const resolvidos = this.todos.filter(
      (envio) => envio !== enviado && envio.situacao() === 'livre',
    );
    resolvidos.forEach((envio) => envio.descartar());
  }
}
