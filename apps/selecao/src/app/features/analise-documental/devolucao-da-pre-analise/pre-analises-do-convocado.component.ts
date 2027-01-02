import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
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
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import { LeituraDoCadastro, type CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import { mudouNoServidor } from '../cadastro/providencia-da-recusa';
import {
  DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO,
  DevolucaoDaPreAnalise,
  PRE_ANALISE_DEVOLVIDA,
  type DevolucaoDaPreAnaliseAEnviar,
} from './devolucao-da-pre-analise';
import { DevolverPreAnaliseDialogComponent } from './devolver-pre-analise-dialog.component';
import { PreAnaliseDoConvocadoComponent } from './pre-analise-do-convocado.component';

const CONFIRME_O_ACESSO = 'Confirme o seu acesso a este cadastro antes de devolver.';
const TERMINE_A_PENDENTE = 'Termine antes a devolução que ficou sem confirmação.';

function quantasForamEncontradas(quantidade: number): string {
  if (quantidade === 0) return 'Esta pessoa candidata não tem pré-análise ligada a esta banca.';
  return quantidade === 1 ? '1 pré-análise encontrada.' : `${quantidade} pré-análises encontradas.`;
}

/**
 * As pré-análises da pessoa candidata, para quem a API diz que conduz a banca de análise. Só são
 * lidas a pedido, porque a API registra o acesso a cada leitura. A devolução de uma delas parte
 * daqui, e a tela reage ao resultado.
 */
@Component({
  selector: 'sel-pre-analises-do-convocado',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    PreAnaliseDoConvocadoComponent,
    DevolverPreAnaliseDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pre-analises-do-convocado.component.html',
})
export class PreAnalisesDoConvocadoComponent {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly devolucao = inject(DevolucaoDaPreAnalise);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  private readonly botaoDeLeitura = viewChild<ElementRef<HTMLButtonElement>>('botaoDeLeitura');
  private readonly dialogo = viewChild(DevolverPreAnaliseDialogComponent);
  protected readonly aberto = signal(false);
  protected readonly restaurarFoco = signal(true);
  /** De que cadastro as pré-análises foram pedidas; nulo até a pessoa pedir. */
  protected readonly pedida = signal<CadastroAAbrir | null>(null);
  protected readonly lista = useApiResource<readonly PreAnaliseDoConvocadoDto[]>(() => {
    const pedida = this.pedida();
    return pedida
      ? preAnalisesDoConvocadoRequest(this.basePath, pedida.local, pedida.avaliacaoId)
      : undefined;
  });
  /** Ausente para quem não conduz a banca: nada das pré-análises aparece. */
  protected readonly conhecida = computed(() => this.leitura.cadastro()?.podeDevolver != null);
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
    registro: computed(() => this.pedida()?.avaliacaoId ?? null),
    recarregar: () => this.lista.reload(),
    destino: () => this.titulo()?.nativeElement,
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
    this.destroyRef.onDestroy(() => this.devolucao.envio.descartar());
    this.reagirAoCadastro();
    this.reagirAoFimDoAcesso();
  }

  private reagirAoCadastro(): void {
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.recomecar());
    });
    effect(() => {
      const deixouDeConduzir = this.leitura.cadastro() !== null && !this.conhecida();
      if (deixouDeConduzir) untracked(() => this.recomecar());
    });
  }

  /** Sem confirmar o acesso, a nova tentativa fica na página, fora do alcance do diálogo aberto. */
  private reagirAoFimDoAcesso(): void {
    effect(() => {
      if (this.leitura.retirada()) untracked(() => this.encerrarAcesso());
    });
    effect(() => {
      if (this.leitura.acessoNaoConfirmado()) untracked(() => this.fecharPelaTela());
    });
  }

  protected ler(): void {
    if (this.lista.isLoading()) return;
    if (this.pedida()) this.lista.reler();
    else this.pedida.set(this.leitura.emTela());
  }

  protected impedimentoDaTela(preAnaliseId: string): string | null {
    if (this.leitura.acessoNaoConfirmado()) return CONFIRME_O_ACESSO;
    const pendente = this.devolucao.pendente();
    return pendente !== null && pendente !== preAnaliseId ? TERMINE_A_PENDENTE : null;
  }

  protected abrirDevolucao(preAnaliseId: string, abridor: HTMLButtonElement): void {
    if (this.impedimentoDaTela(preAnaliseId)) return;
    this.abridor = abridor;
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
    const cadastro = this.leitura.emTela();
    const preAnalise = this.escolhida();
    if (!cadastro || !preAnalise) return null;
    const { preAnaliseId, eTag: etag } = preAnalise;
    return { ...cadastro, preAnaliseId, etag, pedido: { justificativa } };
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

  /** Devolvida, só a lista muda: o cadastro não é lido de novo. */
  private concluir(): void {
    this.fecharPelaTela();
    this.devolucao.rascunho.set('');
    this.leitura.avisar(PRE_ANALISE_DEVOLVIDA);
    this.lista.reler();
  }

  private reagirARecusa(): void {
    const problema = this.devolucao.envio.recusa()?.problema;
    if (!problema) return;
    if (ehRecusaDeAcesso(problema)) void this.relerSeOAcessoContinuar();
    else if (mudouNoServidor(problema)) this.lista.reler();
  }

  private async relerSeOAcessoContinuar(): Promise<void> {
    if (await this.leitura.conferirAcesso()) this.lista.reler();
  }

  /** O botão que abriu o diálogo pode sair da tela: quem fecha diz para onde o foco vai. */
  private fecharPelaTela(): void {
    if (!this.aberto()) return;
    this.restaurarFoco.set(false);
    this.aberto.set(false);
  }

  /** O envio pode ter sido gravado sem a tela saber: quem perde o acesso fica sabendo. */
  private encerrarAcesso(): void {
    const semDesfecho = this.devolucao.envio.semDesfecho();
    this.recomecar();
    if (semDesfecho) this.leitura.informarNaRetirada(DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO);
  }

  /** O que foi lido e escrito sobre um cadastro não passa para outro. */
  private recomecar(): void {
    this.fecharPelaTela();
    this.devolucao.descartar();
    if (this.pedida() === null) return;
    this.lista.descartar();
    this.pedida.set(null);
  }
}
