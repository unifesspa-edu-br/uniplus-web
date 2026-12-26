import { Injectable, computed, inject, signal } from '@angular/core';
import { EnvioComDesfecho } from '@uniplus/shared-core/http';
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

export type ComandoDeEncerramento = Omit<ComandoSobreOCadastro<PedidoDeEncerramentoDto>, 'etag'>;

/** Os atos da votação do cadastro em tela, que precisam viver enquanto puderem ser repetidos. */
@Injectable()
export class AtosDaVotacao {
  private readonly api = inject(VotacaoDaBancaApi);
  readonly voto = new EnvioComDesfecho<ComandoSobreOCadastro<PedidoDeVotoDto>, VotoRegistradoDto>({
    chamar: (comando, contexto) => this.api.votar(comando, contexto),
    identificar: () => 'voto',
  });
  readonly encerramento = new EnvioComDesfecho<ComandoDeEncerramento, VotacaoEncerradaDto>({
    chamar: (comando, contexto) => this.api.encerrar(comando, contexto),
    identificar: () => 'encerramento',
  });
  readonly parecer = new EnvioComDesfecho<
    ComandoSobreOCadastro<PedidoDeParecerDaVotacaoDto>,
    ParecerDaVotacaoRegistradoDto
  >({
    chamar: (comando, contexto) => this.api.registrarParecer(comando, contexto),
    identificar: () => 'parecer',
  });
  private readonly todos = [this.voto, this.encerramento, this.parecer];
  private readonly descartadoSemDesfecho = signal(false);
  /** Algum ato pode ter sido gravado sem a tela saber. */
  readonly semDesfecho = computed(
    () => this.descartadoSemDesfecho() || this.todos.some((envio) => envio.semDesfecho()),
  );

  descartar(): void {
    this.todos.forEach((envio) => envio.descartar());
    this.descartadoSemDesfecho.set(false);
  }

  /** O acesso terminou: os envios saem, e fica a dúvida sobre o que não teve resposta. */
  descartarOsDados(): void {
    const semDesfecho = this.semDesfecho();
    this.descartar();
    this.descartadoSemDesfecho.set(semDesfecho);
  }

  /** A recusa de um ato sai da tela quando se envia outro; o que está sem desfecho fica. */
  descartarAsRecusasAlemDe(enviado: object): void {
    const resolvidos = this.todos.filter(
      (envio) => envio !== enviado && !envio.enviando() && envio.semConfirmacao() === null,
    );
    resolvidos.forEach((envio) => envio.descartar());
  }
}
