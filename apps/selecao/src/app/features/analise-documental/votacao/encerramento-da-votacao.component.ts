import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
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
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { AtosDaVotacao, type ComandoDeEncerramento } from './atos-da-votacao';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { PreenchimentoDoVoto, podeVotarAgora } from './preenchimento-do-voto';
import { TABELA_DA_VOTACAO, reagirARecusaDoAto } from './recusas-da-votacao';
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
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly atos = inject(AtosDaVotacao);
  protected readonly idDaSecao = 'sel-encerramento-da-votacao';
  protected readonly tituloDaRecusa = TITULO_DA_RECUSA;
  protected readonly confirmando = signal(false);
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
    recusaVista(this.atos.encerramento.recusa(), {}, TABELA_DA_VOTACAO),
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
  protected readonly votoPorEnviar = computed(
    () => this.preenchimento.temMudanca() && podeVotarAgora(this.leitura.votacao()),
  );

  constructor() {
    effect(() => {
      const votacao = this.leitura.votacao();
      if (!votacao || !this.confirmando()) return;
      const aPerguntada = votacao.numeroDaVotacao === this.numeroPerguntado;
      if (aPerguntada && votacao.situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA) return;
      untracked(() => this.desistirDaConfirmacao());
    });
  }

  protected acionar(): void {
    if (this.atos.encerramento.enviando()) return;
    const pendente = this.atos.encerramento.semConfirmacao();
    if (pendente) void this.enviar(pendente);
    else this.perguntar();
  }

  protected encerrar(): void {
    const local = this.leituraDoCadastro.emTela();
    const numeroDaVotacao = this.numeroPerguntado;
    if (!local || numeroDaVotacao === null) return;
    void this.enviar({ ...local, pedido: { numeroDaVotacao } });
  }

  private perguntar(): void {
    this.numeroPerguntado = this.leitura.votacao()?.numeroDaVotacao ?? null;
    this.mudouNaConfirmacao.set(false);
    this.confirmando.set(true);
  }

  private desistirDaConfirmacao(): void {
    this.confirmando.set(false);
    this.mudouNaConfirmacao.set(true);
    this.focarOAviso();
  }

  private async enviar(comando: ComandoDeEncerramento): Promise<void> {
    this.atos.descartarAsRecusasAlemDe(this.atos.encerramento);
    const desfecho = await this.atos.encerramento.enviar(comando);
    if (desfecho === null) return;
    if (desfecho === 'aceito') this.confirmar();
    else if (desfecho === 'recusado') this.reagirARecusa();
    else this.focarOAviso();
  }

  private confirmar(): void {
    this.leituraDoCadastro.concluirAcao(avisoDoEncerramento(this.atos.encerramento.resposta()));
    this.leitura.reler();
  }

  private reagirARecusa(): void {
    const leituras = { cadastro: this.leituraDoCadastro, votacao: this.leitura };
    const problema = this.atos.encerramento.recusa()?.problema;
    if (reagirARecusaDoAto(leituras, problema, TITULO_DA_RECUSA)) this.focarOAviso();
  }

  private focarOAviso(): void {
    if (!this.destroyRef.destroyed) levarOFocoARecusa(this.injector, this.idDaSecao);
  }
}
