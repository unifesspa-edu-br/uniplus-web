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
import { AlertComponent, FilterChipsComponent } from '@uniplus/shared-ui/components';

import { BarraDeFiltrosComponent } from '../../../lista-de-convocados/barra-de-filtros.component';
import {
  ListaPaginadaDeConvocadosComponent,
  PESSOAS_POR_PAGINA,
} from '../../../lista-de-convocados/lista-paginada-de-convocados.component';
import { pessoasEncontradas, quantasPessoas } from '../../../lista-de-convocados/quantas-pessoas';
import { camposDosFiltros, filtrosEmUsoDaRelacao } from './campos-dos-filtros';
import { EnviosDaIndicacao } from './envios-da-indicacao';
import { FiltrosDaRelacao } from './filtros-da-relacao';
import { IndicarBancaDialogComponent } from './indicar-banca-dialog.component';
import { ListaDasPessoasComponent } from './lista-das-pessoas.component';
import { podeSerIndicada } from './regras-da-indicacao';
import { ResumoDaRelacao } from './resumo-da-relacao';
import { SelecaoDePessoas } from './selecao-de-pessoas';
import { PREFIXO_DAS_RECUSAS, TEXTOS_DAS_RECUSAS_DA_INDICACAO } from './textos-da-indicacao';

/** Todas as pessoas da análise, com a situação de cada uma, para consultar e indicar a banca. */
@Component({
  selector: 'sel-pessoas-da-analise',
  standalone: true,
  imports: [
    AlertComponent,
    BarraDeFiltrosComponent,
    FilterChipsComponent,
    IndicarBancaDialogComponent,
    ListaDasPessoasComponent,
    ListaPaginadaDeConvocadosComponent,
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
  protected readonly registro = computed(() => {
    const local = this.local();
    return `${local.processoId}|${local.faseId}|${this.analise().bancaDeclaradaId}`;
  });
  protected readonly filtros = new FiltrosDaRelacao(this.escopo, this.analiseId);
  protected readonly resumo = new ResumoDaRelacao(this.escopo, () =>
    resumoDasConvocacoesRequest(
      this.basePath,
      this.local(),
      this.analiseId(),
      this.filtros.doResumo(),
    ),
  );
  protected readonly campos = computed(() => camposDosFiltros(this.resumo.opcoes()));
  protected readonly filtrosAplicados = computed(() =>
    filtrosEmUsoDaRelacao(this.filtros, this.resumo.opcoes()),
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
  protected readonly quantas = quantasPessoas;
  protected readonly contagem = computed(() => {
    const total = this.selecao.selecionadas().length;
    return `${quantasPessoas(total)} ${total === 1 ? 'selecionada' : 'selecionadas'}`;
  });
  protected readonly total = computed(() => {
    const total = this.lista.total();
    if (total === null) return '';
    if (!this.filtros.emUso()) return `Total na análise: ${quantasPessoas(total)}.`;
    return pessoasEncontradas(total);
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
  /** Com o diálogo aberto, o caminho de volta a ele não se oferece. */
  protected readonly chamadaSemConfirmacao = computed(() =>
    this.indicando() ? null : this.envios.chamadaSemConfirmacao(this.local(), this.analiseId()),
  );

  protected readonly analiseIndisponivel = computed(() => {
    const problema = this.lista.problem();
    const codigos = [problema?.code, ...(problema?.errors ?? []).map(({ code }) => code)];
    if (!codigos.includes(`${PREFIXO_DAS_RECUSAS}analise_inexistente`)) return null;
    const texto = TEXTOS_DAS_RECUSAS_DA_INDICACAO.textos['analise_inexistente'];
    return { titulo: 'Análise não disponível', texto };
  });
  protected readonly titulo = () => this.host.nativeElement.querySelector('h2');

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

  private naChamada(chamadaId: string | null): LocalDaChamada | null {
    return chamadaId === null ? null : { ...this.local(), chamadaId };
  }
}
