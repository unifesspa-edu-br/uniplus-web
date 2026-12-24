import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import {
  IndicacaoDaBancaApi,
  SELECAO_BASE_PATH,
  resumoDasConvocacoesRequest,
  type AnaliseComBancasDto,
  type ConvocacaoDaAnaliseDto,
  type LocalDaChamada,
  type LocalDaFase,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  FilterChipsComponent,
  ListFooterComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { EnviosDaIndicacao } from './envios-da-indicacao';
import { FiltrosDaRelacao } from './filtros-da-relacao';
import { FiltrosDasPessoasComponent } from './filtros-das-pessoas.component';
import { IndicarBancaDialogComponent } from './indicar-banca-dialog.component';
import { ListaDasPessoasComponent } from './lista-das-pessoas.component';
import { podeSerIndicada } from './regras-da-indicacao';
import { ResumoDaRelacao } from './resumo-da-relacao';
import { SelecaoDePessoas } from './selecao-de-pessoas';
import {
  PREFIXO_DAS_RECUSAS,
  TEXTOS_DAS_RECUSAS_DA_INDICACAO,
  quantasPessoas,
} from './textos-da-indicacao';

/** Vinte pessoas por página, como a unidade lê a relação. */
const PESSOAS_POR_PAGINA = 20;

/** Todas as pessoas da análise, com a situação de cada uma, para consultar e indicar a banca. */
@Component({
  selector: 'sel-pessoas-da-analise',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    FilterChipsComponent,
    FiltrosDasPessoasComponent,
    IndicarBancaDialogComponent,
    ListFooterComponent,
    ListaDasPessoasComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pessoas-da-analise.component.html',
  styleUrl: './indicacao.css',
})
export class PessoasDaAnaliseComponent {
  readonly local = input.required<LocalDaFase>();
  readonly analise = input.required<AnaliseComBancasDto>();
  readonly atualizarAnalises = output<void>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly api = inject(IndicacaoDaBancaApi);
  private readonly envios = inject(EnviosDaIndicacao);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** Só o identificador: reler as análises não pede a lista de novo. */
  private readonly analiseId = computed(() => this.analise().bancaDeclaradaId);
  /** A conta, a fase e a análise; os filtros ficam de fora, para não desfazer a seleção. */
  private readonly escopo = computed(() => this.envios.escopo(this.local(), this.analiseId()));
  protected readonly filtros = new FiltrosDaRelacao(this.escopo, this.analiseId);
  protected readonly resumo = new ResumoDaRelacao(this.escopo, () =>
    resumoDasConvocacoesRequest(
      this.basePath,
      this.local(),
      this.analiseId(),
      this.filtros.doResumo(),
    ),
  );
  protected readonly lista = new ListaPorCursor<ConvocacaoDaAnaliseDto>({
    escopo: computed(() => `${this.escopo()}|${JSON.stringify(this.filtros.consulta())}`),
    consulta: (janela) =>
      this.api.consultarConvocacoes(this.local(), this.filtros.consulta(), janela),
  });
  protected readonly selecao = new SelecaoDePessoas(
    computed(() => this.lista.itens().filter(podeSerIndicada)),
    this.escopo,
  );
  protected readonly opcoesLimite = [10, PESSOAS_POR_PAGINA, 50, 100];
  protected readonly quantas = quantasPessoas;
  protected readonly contagem = computed(() => {
    const total = this.selecao.selecionadas().length;
    return `${quantasPessoas(total)} ${total === 1 ? 'selecionada' : 'selecionadas'}`;
  });
  protected readonly total = computed(() => {
    const total = this.lista.total();
    if (total === null) return '';
    if (!this.filtros.emUso()) return `Total na análise: ${quantasPessoas(total)}.`;
    return `${quantasPessoas(total)} ${total === 1 ? 'encontrada' : 'encontradas'}.`;
  });
  protected readonly situacoes = computed(() =>
    this.resumo.situacoes().map(({ situacao, quantidade }) => ({
      value: situacao.codigo,
      label: situacao.rotulo,
      count: quantidade,
    })),
  );
  /** Trocar de chamada, análise ou conta fecha o que estava aberto: nada se lê sem novo pedido. */
  protected readonly indicando = linkedSignal({ source: this.escopo, computation: () => false });
  /**
   * O diálogo nasce na primeira indicação e não é desmontado depois: a resposta de um envio em
   * andamento ainda precisa dele quando a pessoa volta à análise.
   */
  protected readonly chamadaDoDialogo = signal<string | null>(null);
  protected readonly localDoDialogo = computed(() => this.naChamada(this.chamadaDoDialogo()));
  protected readonly pessoasDoDialogo = computed(() =>
    this.selecao.selecionadas().filter(({ chamada }) => chamada.id === this.chamadaDoDialogo()),
  );
  protected readonly chamadaSemConfirmacao = computed(() =>
    this.envios.chamadaSemConfirmacao(this.local(), this.analiseId()),
  );

  protected readonly analiseIndisponivel = computed(() => {
    const problema = this.lista.problem();
    const codigos = [problema?.code, ...(problema?.errors ?? []).map(({ code }) => code)];
    return codigos.includes(`${PREFIXO_DAS_RECUSAS}analise_inexistente`)
      ? TEXTOS_DAS_RECUSAS_DA_INDICACAO.textos['analise_inexistente']
      : null;
  });
  private readonly semNinguem = computed(() => {
    const { anterior, proximo } = this.lista.cursores();
    const vazia = this.lista.situacao().estado === 'lido' && this.lista.itens().length === 0;
    return vazia && anterior === null && proximo === null;
  });
  /** Sem ninguém na análise, ou sem ninguém para os filtros em uso. */
  protected readonly vazio = computed(() => {
    if (!this.semNinguem()) return null;
    return this.filtros.emUso() ? 'sem-resultado' : 'ninguem';
  });

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => this.falhaDaLista()),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    destino: () => this.host.nativeElement.querySelector('h2'),
    recusada: computed(() => this.analiseIndisponivel() !== null),
  });

  constructor() {
    this.lista.limite.set(PESSOAS_POR_PAGINA);
  }

  protected indicar(chamadaId: string): void {
    this.chamadaDoDialogo.set(chamadaId);
    this.indicando.set(true);
  }

  protected limparSelecao(): void {
    this.selecao.limpar();
    this.focarOTitulo();
  }

  protected limparFiltros(): void {
    this.filtros.limpar();
    this.focarOTitulo();
  }

  /**
   * O botão que abriu o diálogo some com a gravação, e o foco vai para o título. Se o diálogo já
   * estava fechado e há gente marcada, o foco fica onde está.
   */
  protected aposIndicar(indicadas: readonly string[]): void {
    const comDialogoAberto = this.indicando();
    this.selecao.desmarcar(indicadas);
    this.relerARelacao();
    if (comDialogoAberto || this.selecao.selecionadas().length === 0) this.focarOTitulo();
  }

  protected focarOTitulo(): void {
    afterNextRender(() => this.host.nativeElement.querySelector('h2')?.focus(), {
      injector: this.injector,
    });
  }

  protected aposRecusa(recusadas: readonly string[]): void {
    this.selecao.desmarcar(recusadas);
    this.relerARelacao();
    this.atualizarAnalises.emit();
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }

  /**
   * Com filtro de situação ou de banca, quem foi indicado muda o total, que só se lê na primeira
   * página: a lista volta a ela.
   */
  private relerARelacao(): void {
    this.resumo.reler();
    const mudaOTotal = ['situacao', 'bancaId'] as const;
    if (mudaOTotal.some((campo) => this.filtros.valor(campo) !== null)) this.lista.recomecar();
    else this.lista.reler();
  }

  private falhaDaLista(): string | null {
    const situacao = this.lista.situacao();
    const relevante = situacao.estado === 'falha' && this.analiseIndisponivel() === null;
    return relevante ? situacao.mensagem : null;
  }

  private naChamada(chamadaId: string | null): LocalDaChamada | null {
    return chamadaId === null ? null : { ...this.local(), chamadaId };
  }
}
