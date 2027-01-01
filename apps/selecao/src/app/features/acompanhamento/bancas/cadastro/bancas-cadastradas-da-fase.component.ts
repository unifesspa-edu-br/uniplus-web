import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  analisesComBancasRequest,
  type AnalisesComBancasDto,
  type LocalDaBanca,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
  type SituacaoDaLeitura,
} from '@uniplus/shared-ui/components';

import { focoPerdido } from '../foco-perdido';
import { CatalogoDeAtos } from '../../../processo-seletivo/wizard/passos/cronograma/catalogos/catalogo-de-atos.service';
import { MudancasNasBancas, relerQuandoAsBancasMudarem } from '../mudancas-nas-bancas';
import { AnaliseDasBancasComponent } from './analise-das-bancas.component';
import type { AnaliseDasBancas, BancaDaAnalise, EntrevistaDaAnalise } from './analise-das-bancas';
import { analisesNaTela } from './analises-na-tela';
import { BancaDialogComponent } from './banca-dialog.component';
import { ParametrosDaEntrevistaDialogComponent } from './parametros-da-entrevista-dialog.component';
import type { BancaParaAlterar } from './banca-para-alterar';
import { EncerrarBancaDialogComponent } from './encerrar-banca-dialog.component';
import { EscolherListaDialogComponent } from './escolher-lista-dialog.component';
import type { PeriodoDoCronograma } from './periodo-do-cronograma';
import type { OrigemDosIntegrantes } from './trazer-integrantes.component';
import { ultimaListaLida } from './ultima-lista-lida';

/** O que a janela de cadastro abriu: a análise e, na alteração, a banca. */
interface CadastroEmCurso {
  readonly analise: LocalDaBanca;
  readonly nomeDaAnalise: string;
  readonly banca: BancaParaAlterar | null;
  readonly origens: readonly OrigemDosIntegrantes[];
  readonly periodo: PeriodoDoCronograma;
  readonly organizadaEmChamadas: boolean;
}

const RECUSAS: readonly SituacaoDaLeitura[] = ['nao-encontrada', 'acesso-negado'];

/** O que a janela dos dados da entrevista abriu. */
interface EntrevistaEmCurso extends EntrevistaDaAnalise {
  readonly analise: LocalDaBanca;
  readonly nomeDaAnalise: string;
}

/** O que a janela da lista de conferência abriu. */
interface EscolhaDeListaEmCurso {
  readonly analise: LocalDaBanca;
  readonly nomeDaAnalise: string;
  readonly haListaEmVigor: boolean;
  readonly revisao: string;
}

/** Os painéis das análises de uma fase, com as janelas do que se muda nelas. */
@Component({
  selector: 'sel-bancas-cadastradas-da-fase',
  imports: [
    AnaliseDasBancasComponent,
    BancaDialogComponent,
    ParametrosDaEntrevistaDialogComponent,
    EmptyStateComponent,
    EncerrarBancaDialogComponent,
    EscolherListaDialogComponent,
    FalhaDeLeituraComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bancas-cadastradas-da-fase.component.html',
})
export class BancasCadastradasDaFaseComponent {
  readonly processoId = input.required<string>();
  readonly faseId = input.required<string>();
  readonly nomeDaFase = input.required<string>();
  readonly destinosDasSessoes = input<ReadonlyMap<string, readonly string[]>>(new Map());
  readonly destinosDosRecursos = input<ReadonlyMap<string, readonly string[]>>(new Map());

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly mudancas = inject(MudancasNasBancas);
  private readonly catalogoDeAtos = inject(CatalogoDeAtos);

  private readonly recurso = useApiResource<AnalisesComBancasDto>(() =>
    analisesComBancasRequest(this.basePath, {
      processoId: this.processoId(),
      faseId: this.faseId(),
    }),
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.host.nativeElement.querySelector('h3'),
    { registro: computed(() => `${this.processoId()}|${this.faseId()}`) },
  );
  private readonly lidas = ultimaListaLida({
    chave: computed(() => `${this.processoId()}|${this.faseId()}`),
    lidas: computed(() => this.recurso.data()?.analises ?? null),
    recusada: computed(() => RECUSAS.includes(this.leitura.situacao())),
  });
  protected readonly analises = computed(() =>
    analisesNaTela(
      this.lidas(),
      { processoId: this.processoId(), faseId: this.faseId() },
      this.catalogoDeAtos.rotuloDoAto(),
    ),
  );
  // O alvo fica depois de fechar: a janela precisa existir para devolver o foco.
  protected readonly cadastro = signal<CadastroEmCurso | null>(null);
  protected readonly cadastroAberto = signal(false);
  protected readonly encerramento = signal<BancaDaAnalise | null>(null);
  protected readonly encerramentoAberto = signal(false);

  protected readonly entrevista = signal<EntrevistaEmCurso | null>(null);
  protected readonly entrevistaAberta = signal(false);

  protected readonly escolhaDeLista = signal<EscolhaDeListaEmCurso | null>(null);
  protected readonly escolhaDeListaAberta = signal(false);

  private readonly injector = inject(Injector);
  private readonly algumaJanelaAberta = computed(() =>
    [
      this.cadastroAberto,
      this.entrevistaAberta,
      this.escolhaDeListaAberta,
      this.encerramentoAberto,
    ].some((aberta) => aberta()),
  );

  constructor() {
    relerQuandoAsBancasMudarem(this.faseId, () => this.recurso.reler());
    effect(() => {
      this.analises();
      if (!this.algumaJanelaAberta()) untracked(() => this.devolverOFocoPerdido());
    });
  }

  protected abrirCadastro(analise: AnaliseDasBancas, banca: BancaDaAnalise | null = null): void {
    const local = this.localDaAnalise(analise);
    const cadastro = banca?.cadastro ?? null;
    const origens = analise.bancas.map(({ identificacao }) => ({
      bancaId: identificacao.local.bancaId,
      nome: identificacao.nome,
    }));
    const { titulo: nomeDaAnalise, periodo, organizadaEmChamadas } = analise;
    const dados = { banca: cadastro, origens, periodo, organizadaEmChamadas };
    this.cadastro.set({ analise: local, nomeDaAnalise, ...dados });
    this.cadastroAberto.set(true);
  }

  protected abrirEntrevista(analise: AnaliseDasBancas): void {
    if (analise.entrevista === null) return;
    const local = this.localDaAnalise(analise);
    this.entrevista.set({ ...analise.entrevista, analise: local, nomeDaAnalise: analise.titulo });
    this.entrevistaAberta.set(true);
  }

  protected abrirEscolhaDeLista(analise: AnaliseDasBancas): void {
    const { emVigor, revisao } = analise.lista;
    const local = this.localDaAnalise(analise);
    const escolha = { analise: local, nomeDaAnalise: analise.titulo, revisao };
    this.escolhaDeLista.set({ ...escolha, haListaEmVigor: emVigor !== null });
    this.escolhaDeListaAberta.set(true);
  }

  protected abrirEncerramento(banca: BancaDaAnalise): void {
    this.encerramento.set(banca);
    this.encerramentoAberto.set(true);
  }

  protected avisarMudanca(): void {
    this.mudancas.registrar(this.faseId());
  }

  private localDaAnalise({ etapaId, bancaDeclaradaId }: AnaliseDasBancas): LocalDaBanca {
    const fase = { processoId: this.processoId(), faseId: this.faseId() };
    return { ...fase, etapaId, bancaId: bancaDeclaradaId };
  }

  /**
   * A releitura pode tirar da tela o botão que abriu a janela, e o foco que voltaria a ele cairia
   * no início da página.
   */
  private devolverOFocoPerdido(): void {
    const seletor = this.destinoDoFocoPerdido();
    if (seletor === null) return;
    const devolver = () => {
      if (!focoPerdido()) return;
      this.host.nativeElement.querySelector<HTMLElement>(seletor)?.focus();
    };
    afterNextRender(devolver, { injector: this.injector });
  }

  /** Só há o que devolver depois de uma janela: quem abre a tela não perde o lugar em que estava. */
  private destinoDoFocoPerdido(): string | null {
    const encerrada = this.encerramento();
    const abriuJanela = this.cadastro() ?? this.entrevista() ?? this.escolhaDeLista() ?? encerrada;
    if (abriuJanela === null) return null;
    if (RECUSAS.includes(this.leitura.situacao())) return '[data-leitura-recusada]';
    return encerrada && `[data-banca="${encerrada.identificacao.local.bancaId}"] button`;
  }
}
