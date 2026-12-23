import { DOCUMENT } from '@angular/common';
import { DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { AcompanhamentoDaVerificacao } from '@uniplus/shared-core/http';

/**
 * Repete a consulta enquanto um arquivo espera a verificação. Com a aba oculta ninguém vê o resultado:
 * a repetição espera a volta. Criar em contexto de injeção.
 */
export class VerificacaoComAAbaVisivel {
  private readonly destroyRef = inject(DestroyRef);
  private readonly documento = inject(DOCUMENT);
  private readonly abaVisivel = signal(true);
  private readonly acompanhamento: AcompanhamentoDaVerificacao;

  constructor(consultar: () => void) {
    this.acompanhamento = new AcompanhamentoDaVerificacao(consultar);
  }

  /**
   * Agenda a próxima consulta cada vez que muda um sinal lido por `haArquivoEmVerificacao`: quem chama lê
   * nela também o fim de cada consulta, com resultado ou com erro.
   */
  acompanhar(haArquivoEmVerificacao: () => boolean): void {
    this.acompanharAVisibilidadeDaAba();
    this.destroyRef.onDestroy(() => this.acompanhamento.parar());
    effect(() => {
      const aguardando = haArquivoEmVerificacao() && this.abaVisivel();
      untracked(() => this.acompanhamento.aoReceberSituacao(aguardando));
    });
  }

  /** Um arquivo novo entrou em verificação: a espera volta ao começo. */
  recomecar(): void {
    this.acompanhamento.recomecar();
  }

  /** Agora não é possível consultar: fica para a próxima espera. */
  adiar(): void {
    this.acompanhamento.aoReceberSituacao(true);
  }

  private acompanharAVisibilidadeDaAba(): void {
    const aoMudarAVisibilidade = (): void =>
      this.abaVisivel.set(this.documento.visibilityState !== 'hidden');
    this.documento.addEventListener('visibilitychange', aoMudarAVisibilidade);
    this.destroyRef.onDestroy(() =>
      this.documento.removeEventListener('visibilitychange', aoMudarAVisibilidade),
    );
  }
}
