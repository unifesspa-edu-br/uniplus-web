import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  preAnalisesDoConvocadoRequest,
  type PreAnaliseDoConvocadoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  RegiaoDeAvisoComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import {
  CadastroRetiradoComponent,
  type RetiradaDoCadastro,
} from '../cadastro/cadastro-retirado.component';
import type { CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import { mudouNoServidor } from '../cadastro/providencia-da-recusa';
import { criarRetiradaPorFaltaDeAcesso } from '../retirada-por-falta-de-acesso';
import {
  DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO,
  DevolucaoDaPreAnalise,
  PRE_ANALISE_DEVOLVIDA,
  type DevolucaoDaPreAnaliseAEnviar,
} from './devolucao-da-pre-analise';
import { DevolverPreAnaliseDialogComponent } from './devolver-pre-analise-dialog.component';
import { PreAnaliseDoConvocadoComponent } from './pre-analise-do-convocado.component';

const TERMINE_A_PENDENTE = 'Termine antes a devolução que ficou sem confirmação.';
const SEM_ACESSO_AS_PRE_ANALISES = 'Não é possível ver estas pré-análises';
const VOLTE = 'Volte aos cadastros da banca para continuar.';
const RETIRADA = criarRetiradaPorFaltaDeAcesso({
  acessoTerminou: SEM_ACESSO_AS_PRE_ANALISES,
  saiuDaTela: SEM_ACESSO_AS_PRE_ANALISES,
  naoDisponivel: 'Estas pré-análises não estão disponíveis para você.',
  semAcesso: `Você não tem acesso a estas pré-análises. ${VOLTE}`,
  volte: VOLTE,
});

function quantasForamEncontradas(quantidade: number): string {
  if (quantidade === 0) return 'Esta pessoa candidata não tem pré-análise ligada a esta banca.';
  return quantidade === 1 ? '1 pré-análise encontrada.' : `${quantidade} pré-análises encontradas.`;
}

/**
 * As pré-análises da pessoa candidata e a devolução de uma delas. A API registra o acesso a cada
 * leitura da lista, que por isso é lida ao abrir e, depois, só a pedido, após devolver ou após uma
 * recusa. A própria lista diz se a pessoa conduz a banca: recusada, nada dela fica em tela.
 */
@Component({
  selector: 'sel-pre-analises-do-convocado',
  standalone: true,
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    RegiaoDeAvisoComponent,
    CadastroRetiradoComponent,
    PreAnaliseDoConvocadoComponent,
    DevolverPreAnaliseDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pre-analises-do-convocado.component.html',
})
export class PreAnalisesDoConvocadoComponent {
  readonly cadastro = input.required<CadastroAAbrir>();
  /** Quem é a pessoa candidata; nulo quando a navegação não a trouxe. */
  readonly pessoa = input.required<string | null>();
  /** Para onde o foco vai depois de uma nova tentativa que deu certo. */
  readonly destinoDoFoco = input.required<() => HTMLElement | null>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  protected readonly devolucao = inject(DevolucaoDaPreAnalise);
  private readonly botaoDeLeitura = viewChild<ElementRef<HTMLButtonElement>>('botaoDeLeitura');
  private readonly dialogo = viewChild(DevolverPreAnaliseDialogComponent);
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly textoDeDevolvida = PRE_ANALISE_DEVOLVIDA;
  protected readonly devolvida = signal(false);
  protected readonly aberto = signal(false);
  protected readonly restaurarFoco = signal(true);
  /** A releitura que uma recusa de acesso pediu ainda não respondeu. */
  private readonly conferindoAcesso = signal(false);
  protected readonly retirada = signal<RetiradaDoCadastro | null>(null);
  protected readonly lista = useApiResource<readonly PreAnaliseDoConvocadoDto[]>(() => {
    const { local, avaliacaoId } = this.cadastro();
    return preAnalisesDoConvocadoRequest(this.basePath, local, avaliacaoId);
  });
  private readonly recusaDaLista = computed(() =>
    RETIRADA.retiradaPorFaltaDeAcesso(this.lista.problem()),
  );
  protected readonly itens = computed(() => this.lista.data() ?? []);
  protected readonly situacaoDaLeitura = computed(() => {
    if (this.lista.isLoading()) return 'Carregando as pré-análises';
    const lidas = this.lista.data();
    return lidas ? quantasForamEncontradas(lidas.length) : '';
  });
  protected readonly acompanhamento = acompanharLeitura({
    assunto: 'pré-análises',
    falha: computed(() => textoDaFalhaDaLeitura(this.lista, this.problemI18n)),
    pendente: this.lista.isLoading,
    registro: computed(() => this.cadastro().avaliacaoId),
    recarregar: () => this.lista.reload(),
    destino: () => this.destinoDoFoco()(),
  });
  private readonly escolhidaNaLista = computed(
    () => this.itens().find((item) => item.preAnaliseId === this.devolucao.escolhida()) ?? null,
  );
  /** A última leitura da pré-análise escolhida, para o diálogo não a perder numa releitura. */
  protected readonly escolhida = linkedSignal<
    { id: string | null; lida: PreAnaliseDoConvocadoDto | null },
    PreAnaliseDoConvocadoDto | null
  >({
    source: () => ({ id: this.devolucao.escolhida(), lida: this.escolhidaNaLista() }),
    computation: ({ id, lida }, anterior) => (id ? (lida ?? anterior?.value ?? null) : null),
  });
  /** A pendente cujo item a tela não mostra: a seção oferece repetir no lugar dele. */
  protected readonly pendenteForaDaLista = computed(() => {
    const semItem = this.devolucao.pendente() !== null && this.escolhidaNaLista() === null;
    return semItem ? this.escolhida() : null;
  });
  private abridor: HTMLButtonElement | null = null;
  protected readonly impedimentoDaLista = computed(() => {
    if (this.lista.isLoading()) return 'Aguarde as pré-análises terminarem de carregar.';
    if (!this.lista.data()) {
      return 'Não foi possível atualizar a pré-análise. Feche e atualize a lista.';
    }
    return this.escolhidaNaLista() ? null : 'Não é possível devolver esta pré-análise agora.';
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.devolucao.descartar());
    effect(() => {
      const recusa = this.recusaDaLista();
      if (recusa) untracked(() => this.encerrarAcesso(recusa));
    });
    effect(() => {
      if (!this.conferindoAcesso() || this.lista.isLoading()) return;
      untracked(() => this.concluirConferencia());
    });
  }

  protected ler(): void {
    if (!this.lista.isLoading()) this.lista.reler();
  }

  protected impedimentoDaTela(preAnaliseId: string): string | null {
    const pendente = this.devolucao.pendente();
    return pendente !== null && pendente !== preAnaliseId ? TERMINE_A_PENDENTE : null;
  }

  protected abrirDevolucao(preAnaliseId: string, abridor: HTMLButtonElement): void {
    if (this.impedimentoDaTela(preAnaliseId)) return;
    this.abridor = abridor;
    this.devolvida.set(false);
    this.anunciador.dizer('');
    if (this.devolucao.pendente() === null) this.prepararDevolucao(preAnaliseId);
    this.devolucao.escolhida.set(preAnaliseId);
    this.restaurarFoco.set(true);
    this.aberto.set(true);
  }

  /** A recusa anterior não volta; o texto só continua para a mesma pré-análise. */
  private prepararDevolucao(preAnaliseId: string): void {
    if (this.devolucao.escolhida() !== preAnaliseId) this.devolucao.rascunho.set('');
    this.devolucao.envio.descartar();
  }

  /** A pessoa fechou o diálogo: desiste do texto, menos do que foi enviado sem confirmação. */
  protected mudarAbertura(aberto: boolean): void {
    this.aberto.set(aberto);
    if (!aberto && this.devolucao.pendente() === null) this.devolucao.rascunho.set('');
  }

  /** O botão que abriu o diálogo pode ter saído da tela: o foco vai ao de ler de novo. */
  protected retomarOFoco(): void {
    if (this.restaurarFoco() && !this.abridor?.isConnected) {
      this.botaoDeLeitura()?.nativeElement.focus();
    }
  }

  protected async devolver(justificativa: string): Promise<void> {
    const comando = this.comandoDaEscolhida(justificativa);
    if (comando) await this.enviar(comando);
  }

  protected async repetir(): Promise<void> {
    const comando = this.devolucao.envio.semConfirmacao();
    if (comando) await this.enviar(comando);
  }

  private comandoDaEscolhida(justificativa: string): DevolucaoDaPreAnaliseAEnviar | null {
    const preAnalise = this.escolhida();
    if (!preAnalise) return null;
    const { preAnaliseId, eTag: etag } = preAnalise;
    return { ...this.cadastro(), preAnaliseId, etag, pedido: { justificativa } };
  }

  private async enviar(comando: DevolucaoDaPreAnaliseAEnviar): Promise<void> {
    const desfecho = await this.devolucao.envio.enviar(comando);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'aceito') {
      this.concluir();
      return;
    }
    this.dialogo()?.focarARecusa();
    if (desfecho === 'recusado') this.reagirARecusa();
  }

  /** Devolvida, a pré-análise deixa de oferecer a devolução: o foco vai ao botão de ler de novo. */
  private concluir(): void {
    this.fecharPelaTela();
    this.devolucao.rascunho.set('');
    this.devolvida.set(true);
    this.anunciador.dizer(PRE_ANALISE_DEVOLVIDA);
    this.lista.reler();
    this.focarOBotaoDeLeitura();
  }

  private focarOBotaoDeLeitura(): void {
    afterNextRender(() => this.botaoDeLeitura()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  /** A releitura traz o que mudou e, se o acesso terminou, a recusa que tira os dados da tela. */
  private reagirARecusa(): void {
    const problema = this.devolucao.envio.recusa()?.problema;
    if (!problema) return;
    const deAcesso = ehRecusaDeAcesso(problema);
    if (!deAcesso && !mudouNoServidor(problema)) return;
    this.lista.reler();
    this.conferindoAcesso.set(deAcesso);
  }

  /** Sem confirmar o acesso, a nova tentativa fica na página, fora do alcance do diálogo aberto. */
  private concluirConferencia(): void {
    this.conferindoAcesso.set(false);
    if (this.lista.data()) return;
    this.fecharPelaTela();
    this.focarOBotaoDeLeitura();
  }

  /** O botão que abriu o diálogo pode sair da tela: quem fecha diz para onde o foco vai. */
  private fecharPelaTela(): void {
    this.restaurarFoco.set(false);
    this.aberto.set(false);
  }

  /** O envio pode ter sido gravado sem a tela saber: quem perde o acesso fica sabendo. */
  private encerrarAcesso(recusa: RetiradaDoCadastro): void {
    const { titulo, mensagens } = recusa;
    const semDesfecho = this.devolucao.envio.semDesfecho();
    const aviso = semDesfecho ? [DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO] : [];
    this.devolucao.descartar();
    this.anunciador.dizer('');
    this.retirada.set({ titulo, mensagens: [...mensagens, ...aviso] });
  }
}
