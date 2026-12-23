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
}

/**
 * A abertura de um documento do processo em nova aba, um de cada vez, com o que a tela mostra
 * enquanto espera e quando não dá certo. Provido pela página que abre documentos.
 */
@Injectable()
export class AberturaDeDocumento {
  private readonly problemI18n = inject(ProblemI18nService);

  private readonly documentoAbrindo = signal<string | null>(null);
  private readonly mensagemDeErro = signal<string | null>(null);

  /** O documento cujo acesso está sendo pedido, para o botão anunciar a espera. */
  readonly abrindo = this.documentoAbrindo.asReadonly();
  readonly erro = this.mensagemDeErro.asReadonly();

  limparErro(): void {
    this.mensagemDeErro.set(null);
  }

  async abrir(documentoAPublicarId: string, pedido: PedidoDeAbertura): Promise<void> {
    if (this.documentoAbrindo() !== null) return;

    this.documentoAbrindo.set(documentoAPublicarId);
    this.limparErro();
    try {
      this.informarFalha(await abrirAcessoEmNovaAba(pedido.pedirAcesso, pedido.aindaVale));
    } finally {
      this.documentoAbrindo.set(null);
    }
  }

  private informarFalha(desfecho: Awaited<ReturnType<typeof abrirAcessoEmNovaAba>>): void {
    if (desfecho.situacao === 'bloqueada') {
      this.mensagemDeErro.set(
        'O navegador bloqueou a abertura do documento. Permita pop-ups para este endereço e tente de novo.',
      );
    } else if (desfecho.situacao === 'recusada') {
      this.mensagemDeErro.set(this.problemI18n.resolve(desfecho.problem).title);
    }
  }
}
