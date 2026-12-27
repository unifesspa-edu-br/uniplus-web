import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  abrirAcessoEmNovaAba,
  type DesfechoDaAbertura,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';

import { ABERTURA_BLOQUEADA } from '../inscricoes/textos-da-abertura';
import { type EscolhaDoArquivo, OrigemDosArquivos } from './origem-dos-arquivos';
import { textoDaRecusaDoArquivo } from './recusa-do-arquivo';

export interface RecusaDoArquivo extends EscolhaDoArquivo {
  readonly mensagem: string;
  /** O acesso não pôde ser registrado: o mesmo pedido pode ser feito de novo. */
  readonly podeTentarDeNovo: boolean;
}

/**
 * A abertura dos arquivos em tela, para ver ou para baixar, uma por vez. O endereço é pedido a
 * cada vez e não é guardado. Nos dois casos ele é levado a uma aba nova: se o armazenamento falhar,
 * o erro fica nela e a tela, com o que está por gravar, não se perde. Provida pela página.
 */
@Injectable()
export class AberturaDoArquivo {
  private readonly origem = inject(OrigemDosArquivos);
  private readonly problemI18n = inject(ProblemI18nService);
  private geracao = 0;
  readonly abrindo = signal<EscolhaDoArquivo | null>(null);
  readonly recusa = signal<RecusaDoArquivo | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.descartar());
  }

  /** Esquece o pedido em curso: o que está em tela mudou. */
  descartar(): void {
    this.geracao += 1;
    this.abrindo.set(null);
    this.recusa.set(null);
  }

  /** Tem de rodar dentro do clique: a aba do arquivo nasce antes do primeiro `await`. */
  async abrir(arquivo: EscolhaDoArquivo): Promise<void> {
    if (this.abrindo() !== null) return;
    this.recusa.set(null);
    this.abrindo.set({ arquivoId: arquivo.arquivoId, forma: arquivo.forma });
    const geracao = this.geracao;
    const recusa = await this.pedir(arquivo, () => geracao === this.geracao);
    if (geracao !== this.geracao) return;
    this.recusa.set(recusa);
    this.abrindo.set(null);
  }

  private async pedir(
    escolha: EscolhaDoArquivo,
    aindaVale: () => boolean,
  ): Promise<RecusaDoArquivo | null> {
    const pedido = this.origem.acesso(escolha);
    const acesso = () => firstValueFrom(pedido);
    try {
      return this.recusaDoDesfecho(escolha, await abrirAcessoEmNovaAba(acesso, aindaVale));
    } catch (erro: unknown) {
      const mensagem = this.problemI18n.mensagemDaFalha(erro);
      return { ...escolha, mensagem, podeTentarDeNovo: true };
    }
  }

  private recusaDoDesfecho(
    escolha: EscolhaDoArquivo,
    desfecho: DesfechoDaAbertura,
  ): RecusaDoArquivo | null {
    if (desfecho.situacao === 'recusada') return this.recusaDe(escolha, desfecho.problem);
    if (desfecho.situacao !== 'bloqueada') return null;
    return { ...escolha, mensagem: ABERTURA_BLOQUEADA, podeTentarDeNovo: true };
  }

  private recusaDe(escolha: EscolhaDoArquivo, problema: ProblemDetails): RecusaDoArquivo | null {
    if (this.origem.retirouPelaRecusa(problema)) return null;
    return { ...escolha, ...textoDaRecusaDoArquivo(problema, this.problemI18n) };
  }
}
