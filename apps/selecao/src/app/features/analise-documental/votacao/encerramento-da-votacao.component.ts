import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  AlertComponent,
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';

import { comTextoDaPermissao } from '../../../acesso/textos-da-recusa';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { tituloDoRegistro } from '../cadastro/titulo-do-registro';
import { AtosDaVotacao } from './atos-da-votacao';
import { envioDoAto } from './envio-do-ato';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { PreenchimentoDoVoto } from './preenchimento-do-voto';
import { TABELA_DA_VOTACAO } from './recusas-da-votacao';
import { avisoDoEncerramento, quantosNaoVotaram } from './textos-da-votacao';

const TITULO_DA_RECUSA = 'Não foi possível encerrar a votação';

/** A contagem dos votos por quem conduz a banca, quando a API a aceita. */
@Component({
  selector: 'sel-encerramento-da-votacao',
  standalone: true,
  imports: [
    AlertComponent,
    ConfirmDialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './encerramento-da-votacao.component.html',
})
export class EncerramentoDaVotacaoComponent {
  private readonly leituraDoCadastro = inject(LeituraDoCadastro);
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly preenchimento = inject(PreenchimentoDoVoto);
  protected readonly votoPorEnviar = this.preenchimento.porEnviar;
  protected readonly atos = inject(AtosDaVotacao);
  protected readonly idDaSecao = 'sel-encerramento-da-votacao';
  protected readonly tituloDaRecusa = computed(() =>
    tituloDoRegistro(this.atos.encerramento.semDesfecho(), TITULO_DA_RECUSA),
  );
  private readonly ato = envioDoAto({
    envio: this.atos.encerramento,
    tituloDaRecusa: TITULO_DA_RECUSA,
    idDaSecao: () => this.idDaSecao,
    aoAceitar: avisoDoEncerramento,
  });
  protected readonly confirmando = signal(false);
  /** Sem confirmar o acesso, o diálogo cobriria o aviso e a nova tentativa. */
  protected readonly esperaOAcesso = computed(
    () =>
      this.leituraDoCadastro.acessoNaoConfirmado() &&
      this.atos.encerramento.semConfirmacao() === null,
  );
  protected readonly motivoDaIndisponibilidade = computed(() => {
    if (this.atos.encerramento.enviando()) return `${this.idDaSecao}-enviando`;
    return this.esperaOAcesso() ? `${this.idDaSecao}-sem-acesso` : null;
  });
  /** A votação sobre a qual o diálogo perguntou: é ela, e só ela, que se encerra. */
  private numeroPerguntado: number | null = null;
  protected readonly mudouNaConfirmacao = signal(false);
  private readonly aberta = computed(
    () => this.leitura.votacao()?.situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA,
  );
  /** Enquanto o envio não se resolve, o botão fica para ele ser repetido. */
  protected readonly oferecido = computed(
    () =>
      this.atos.encerramento.enviando() ||
      this.atos.encerramento.semConfirmacao() !== null ||
      (this.aberta() && this.leitura.votacao()?.minhaParticipacao.podeEncerrar === true),
  );
  /** Só quem conduz lê por que não pode encerrar. */
  protected readonly impedimentos = computed(() => {
    const participacao = this.leitura.votacao()?.minhaParticipacao;
    if (this.oferecido() || !this.aberta() || !participacao?.conduz) return [];
    return participacao.impedimentosDoEncerramento;
  });
  protected readonly recusa = computed(() =>
    recusaVista(comTextoDaPermissao(this.atos.encerramento.recusa()), {}, TABELA_DA_VOTACAO),
  );
  protected readonly visivel = computed(
    () =>
      this.oferecido() ||
      this.impedimentos().length > 0 ||
      this.atos.encerramento.recusa() !== null ||
      this.mudouNaConfirmacao(),
  );
  protected readonly pergunta = computed(() => {
    const votacao = this.leitura.votacao();
    const semVoto = Math.max(0, (votacao?.lugares.length ?? 0) - (votacao?.votosRegistrados ?? 0));
    return `${quantosNaoVotaram(semVoto)} Depois do encerramento, não é possível votar nem alterar o voto nesta votação.`;
  });

  constructor() {
    effect(() => {
      const votacao = this.leitura.votacao();
      if (!votacao || !this.confirmando()) return;
      const aPerguntada = votacao.numeroDaVotacao === this.numeroPerguntado;
      if (aPerguntada && votacao.situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA) return;
      untracked(() => this.desistirDaConfirmacao());
    });
    effect(() => {
      if (this.leituraDoCadastro.acessoNaoConfirmado()) this.confirmando.set(false);
    });
  }

  protected acionar(): void {
    if (this.atos.encerramento.enviando()) return;
    const pendente = this.atos.encerramento.semConfirmacao();
    if (pendente) void this.ato.enviar(pendente);
    else if (!this.esperaOAcesso()) this.perguntar();
  }

  protected encerrar(): void {
    const local = this.leituraDoCadastro.emTela();
    const numeroDaVotacao = this.numeroPerguntado;
    if (!local || numeroDaVotacao === null) return;
    void this.ato.enviar({ ...local, pedido: { numeroDaVotacao } });
  }

  private perguntar(): void {
    this.numeroPerguntado = this.leitura.votacao()?.numeroDaVotacao ?? null;
    this.mudouNaConfirmacao.set(false);
    this.confirmando.set(true);
  }

  private desistirDaConfirmacao(): void {
    this.confirmando.set(false);
    this.mudouNaConfirmacao.set(true);
    this.ato.focarOAviso();
  }
}
