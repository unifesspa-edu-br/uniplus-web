import { Injectable, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  abrirAcessoEmNovaAba,
  type ApiResult,
} from '@uniplus/shared-core/http';

/** O acesso a pedir para um documento, e se a tela ainda é a que o pediu. */
export interface PedidoDeAbertura {
  readonly pedirAcesso: () => Promise<ApiResult<{ readonly url: string }>>;
  readonly aindaVale: () => boolean;
  /** O que dizer quando o navegador bloqueia a nova aba, para nomear o documento. */
  readonly avisoDeBloqueio?: string;
}

const AVISO_DE_BLOQUEIO =
  'O navegador bloqueou a abertura do documento. Permita pop-ups para este endereço e tente de novo.';

/**
 * A abertura de um documento do processo em nova aba, um de cada vez, com o que a tela mostra
 * enquanto espera e quando não dá certo. Provido por quem abre documentos, para que cada um tenha a
 * sua espera e o seu erro.
 */
@Injectable()
export class AberturaDeDocumento {
  private readonly problemI18n = inject(ProblemI18nService);

  private readonly documentoAbrindo = signal<string | null>(null);
  private readonly mensagemDeErro = signal<string | null>(null);
  private geracao = 0;

  /** O documento cujo acesso está sendo pedido, para o botão anunciar a espera. */
  readonly abrindo = this.documentoAbrindo.asReadonly();
  readonly erro = this.mensagemDeErro.asReadonly();

  limparErro(): void {
    this.mensagemDeErro.set(null);
  }

  /** Esquece o pedido em curso: a resposta dele já não muda a tela, e outra abertura pode começar. */
  abandonar(): void {
    this.geracao += 1;
    this.documentoAbrindo.set(null);
    this.limparErro();
  }

  async abrir(documentoAPublicarId: string, pedido: PedidoDeAbertura): Promise<void> {
    // O botão em espera só se anuncia indisponível (`aria-disabled`), e isso não impede o clique.
    if (this.documentoAbrindo() !== null) return;

    this.documentoAbrindo.set(documentoAPublicarId);
    this.limparErro();
    await this.abrirEmNovaAba(pedido, this.geracao);
  }

  private async abrirEmNovaAba(pedido: PedidoDeAbertura, geracao: number): Promise<void> {
    const atual = () => geracao === this.geracao;
    try {
      const aindaVale = () => atual() && pedido.aindaVale();
      const desfecho = await abrirAcessoEmNovaAba(pedido.pedirAcesso, aindaVale);
      if (atual()) this.informarFalha(desfecho, pedido.avisoDeBloqueio ?? AVISO_DE_BLOQUEIO);
    } finally {
      if (atual()) this.documentoAbrindo.set(null);
    }
  }

  private informarFalha(
    desfecho: Awaited<ReturnType<typeof abrirAcessoEmNovaAba>>,
    avisoDeBloqueio: string,
  ): void {
    if (desfecho.situacao === 'bloqueada') {
      this.mensagemDeErro.set(avisoDeBloqueio);
    } else if (desfecho.situacao === 'recusada') {
      this.mensagemDeErro.set(this.problemI18n.resolve(desfecho.problem).title);
    }
  }
}
