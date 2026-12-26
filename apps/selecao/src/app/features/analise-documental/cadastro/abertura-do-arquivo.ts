import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  abrirAcessoEmNovaAba,
  type DesfechoDaAbertura,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  CadastrosDaBancaApi,
  type FormaDeEntregaDoArquivo,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import { ABERTURA_BLOQUEADA } from '../../inscricoes/textos-da-abertura';
import { LeituraDoCadastro } from './leitura-do-cadastro';
import { retiradaPeloArquivo, textoDaRecusaDoArquivo } from './recusa-do-arquivo';

export interface ArquivoDoCadastro {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly arquivoId: string;
  readonly forma: FormaDeEntregaDoArquivo;
}

/** O pedido em curso ou recusado: o arquivo e o que se queria fazer com ele. */
export type EscolhaDoArquivo = Pick<ArquivoDoCadastro, 'arquivoId' | 'forma'>;

export interface RecusaDoArquivo extends EscolhaDoArquivo {
  readonly mensagem: string;
  /** O acesso não pôde ser registrado: o mesmo pedido pode ser feito de novo. */
  readonly podeTentarDeNovo: boolean;
}

/**
 * A abertura dos arquivos do cadastro, para ver ou para baixar, uma por vez. O endereço é pedido a
 * cada vez e não é guardado. Nos dois casos ele é levado a uma aba nova: se o armazenamento falhar,
 * o erro fica nela e a tela, com o que está por gravar, não se perde. Provida pela página.
 */
@Injectable()
export class AberturaDoArquivo {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leitura = inject(LeituraDoCadastro);
  private geracao = 0;
  readonly abrindo = signal<EscolhaDoArquivo | null>(null);
  readonly recusa = signal<RecusaDoArquivo | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.descartar());
  }

  /** Esquece o pedido em curso: o cadastro em tela mudou. */
  descartar(): void {
    this.geracao += 1;
    this.abrindo.set(null);
    this.recusa.set(null);
  }

  /** Tem de rodar dentro do clique: a aba do arquivo nasce antes do primeiro `await`. */
  async abrir(arquivo: ArquivoDoCadastro): Promise<void> {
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
    { local, ...pedido }: ArquivoDoCadastro,
    aindaVale: () => boolean,
  ): Promise<RecusaDoArquivo | null> {
    const escolha = { arquivoId: pedido.arquivoId, forma: pedido.forma };
    const acesso = () => firstValueFrom(this.api.obterAcessoAoArquivo(local, pedido));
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
    if (ehRecusaSoDaAcao(problema)) void this.leitura.conferirAcesso();
    const retirada = retiradaPeloArquivo(problema);
    if (!retirada) return { ...escolha, ...textoDaRecusaDoArquivo(problema, this.problemI18n) };
    this.leitura.retirar(retirada);
    return null;
  }
}
