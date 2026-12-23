import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  abrirAcessoEmNovaAba,
  type DesfechoDaAbertura,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { CadastrosDaBancaApi, type LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { ABERTURA_BLOQUEADA, ARQUIVO_NAO_DISPONIVEL } from '../../inscricoes/textos-da-abertura';

export interface ArquivoDoCadastro {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly arquivoId: string;
}

export interface RecusaDoArquivo {
  readonly arquivoId: string;
  readonly mensagem: string;
  /** O acesso não pôde ser registrado: o mesmo pedido pode ser feito de novo. */
  readonly podeTentarDeNovo: boolean;
}

const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  'uniplus.selecao.documento_da_inscricao.arquivo_nao_encontrado': ARQUIVO_NAO_DISPONIVEL,
  'uniplus.selecao.avaliacao.nao_encontrada': 'O cadastro não foi encontrado nesta banca.',
  'uniplus.auth.impedido_por_inscricao_no_processo':
    'Quem tem inscrição no processo seletivo não abre os arquivos dele.',
  'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar':
    'Não foi possível registrar o seu acesso ao arquivo, e por isso ele não foi aberto.',
};
const FALHA_AO_REGISTRAR = 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar';
const SEM_ACESSO = 'Você não tem mais acesso a este cadastro.';

/**
 * A abertura dos arquivos do cadastro, uma por vez. O endereço é pedido a cada abertura e não é
 * guardado. Provida pela página.
 */
@Injectable()
export class AberturaDoArquivo {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private geracao = 0;
  readonly abrindo = signal<string | null>(null);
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
    this.abrindo.set(arquivo.arquivoId);
    const geracao = this.geracao;
    const recusa = await this.pedir(arquivo, () => geracao === this.geracao);
    if (geracao !== this.geracao) return;
    this.recusa.set(recusa);
    this.abrindo.set(null);
  }

  private async pedir(
    { local, avaliacaoId, arquivoId }: ArquivoDoCadastro,
    aindaVale: () => boolean,
  ): Promise<RecusaDoArquivo | null> {
    const acesso = () =>
      firstValueFrom(this.api.obterAcessoAoArquivo(local, avaliacaoId, arquivoId));
    try {
      return this.recusaDoDesfecho(arquivoId, await abrirAcessoEmNovaAba(acesso, aindaVale));
    } catch (erro: unknown) {
      const mensagem = this.problemI18n.mensagemDaFalha(erro);
      return { arquivoId, mensagem, podeTentarDeNovo: true };
    }
  }

  private recusaDoDesfecho(
    arquivoId: string,
    desfecho: DesfechoDaAbertura,
  ): RecusaDoArquivo | null {
    if (desfecho.situacao === 'recusada') return this.recusaDe(arquivoId, desfecho.problem);
    if (desfecho.situacao !== 'bloqueada') return null;
    return { arquivoId, mensagem: ABERTURA_BLOQUEADA, podeTentarDeNovo: true };
  }

  private recusaDe(arquivoId: string, problema: ProblemDetails): RecusaDoArquivo {
    const semAcesso = problema.status === 404 ? SEM_ACESSO : null;
    const mensagem =
      TEXTO_DA_RECUSA[problema.code] ?? semAcesso ?? this.problemI18n.resolve(problema).title;
    const podeTentarDeNovo = problema.code === FALHA_AO_REGISTRAR || problema.status >= 500;
    return { arquivoId, mensagem, podeTentarDeNovo };
  }
}
