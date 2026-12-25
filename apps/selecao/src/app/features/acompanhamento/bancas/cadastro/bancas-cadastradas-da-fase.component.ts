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
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
  type SituacaoDaLeitura,
} from '@uniplus/shared-ui/components';

import { MudancasNasBancas, relerQuandoAsBancasMudarem } from '../mudancas-nas-bancas';
import { AnaliseDasBancasComponent } from './analise-das-bancas.component';
import type { AnaliseDasBancas, BancaDaAnalise, EntrevistaDaAnalise } from './analise-das-bancas';
import { analisesNaTela } from './analises-na-tela';
import { BancaDialogComponent } from './banca-dialog.component';
import { ParametrosDaEntrevistaDialogComponent } from './parametros-da-entrevista-dialog.component';
import type { BancaParaAlterar } from './banca-para-alterar';
import { EncerrarBancaDialogComponent } from './encerrar-banca-dialog.component';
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
}

const RECUSAS: readonly SituacaoDaLeitura[] = ['nao-encontrada', 'acesso-negado'];

/** O que a janela dos dados da entrevista abriu. */
interface EntrevistaEmCurso extends EntrevistaDaAnalise {
  readonly analise: LocalDaBanca;
  readonly nomeDaAnalise: string;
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
    FalhaDeLeituraComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bancas-cadastradas-da-fase.component.html',
})
export class BancasCadastradasDaFaseComponent {
  readonly processo = input.required<ProcessoSeletivoDto>();
  readonly faseId = input.required<string>();
  readonly nomeDaFase = input.required<string>();
  readonly destinosDasSessoes = input<ReadonlyMap<string, readonly string[]>>(new Map());
  readonly destinosDosRecursos = input<ReadonlyMap<string, readonly string[]>>(new Map());

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly mudancas = inject(MudancasNasBancas);

  // Só o identificador: reler o processo não pode refazer a consulta e fechar o que está aberto.
  private readonly processoId = computed(() => this.processo().id);
  private readonly recurso = useApiResource<AnalisesComBancasDto>(() =>
    analisesComBancasRequest(this.basePath, {
      processoId: this.processoId(),
      faseId: this.faseId(),
    }),
  );
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, () =>
    this.host.nativeElement.querySelector('h3'),
  );
  private readonly lidas = ultimaListaLida({
    chave: computed(() => `${this.processoId()}|${this.faseId()}`),
    lidas: computed(() => this.recurso.data()?.analises ?? null),
    recusada: computed(() => RECUSAS.includes(this.leitura.situacao())),
  });
  protected readonly analises = computed(() =>
    analisesNaTela(this.lidas(), this.processo(), this.faseId()),
  );
  protected readonly organizadaEmChamadas = computed(
    () =>
      this.processo().cronogramaFases.find((fase) => fase.id === this.faseId())?.tipoFase
        .organizadaEmChamadas ?? false,
  );

  // O alvo fica depois de fechar: a janela precisa existir para devolver o foco.
  protected readonly cadastro = signal<CadastroEmCurso | null>(null);
  protected readonly cadastroAberto = signal(false);
  protected readonly encerramento = signal<BancaDaAnalise | null>(null);
  protected readonly encerramentoAberto = signal(false);

  protected readonly entrevista = signal<EntrevistaEmCurso | null>(null);
  protected readonly entrevistaAberta = signal(false);

  private readonly injector = inject(Injector);

  constructor() {
    relerQuandoAsBancasMudarem(this.faseId, () => this.recurso.reler());
    effect(() => {
      this.analises();
      untracked(() => this.devolverOFocoPerdido());
    });
  }

  protected abrirCadastro(analise: AnaliseDasBancas, banca: BancaDaAnalise | null = null): void {
    const local = this.localDaAnalise(analise);
    const cadastro = banca?.cadastro ?? null;
    const origens = analise.bancas.map(({ identificacao }) => ({
      bancaId: identificacao.local.bancaId,
      nome: identificacao.nome,
    }));
    const { titulo: nomeDaAnalise, periodo } = analise;
    this.cadastro.set({ analise: local, nomeDaAnalise, banca: cadastro, origens, periodo });
    this.cadastroAberto.set(true);
  }

  protected abrirEntrevista(analise: AnaliseDasBancas): void {
    if (analise.entrevista === null) return;
    const local = this.localDaAnalise(analise);
    this.entrevista.set({ ...analise.entrevista, analise: local, nomeDaAnalise: analise.titulo });
    this.entrevistaAberta.set(true);
  }

  protected abrirEncerramento(banca: BancaDaAnalise): void {
    this.encerramento.set(banca);
    this.encerramentoAberto.set(true);
  }

  protected avisarMudanca(): void {
    this.mudancas.registrar(this.faseId());
  }

  private localDaAnalise({ etapaId, bancaDeclaradaId }: AnaliseDasBancas): LocalDaBanca {
    const processoId = this.processo().id;
    return { processoId, faseId: this.faseId(), etapaId, bancaId: bancaDeclaradaId };
  }

  /**
   * A banca encerrada perde os botões quando a lista volta, e o foco que estava neles cairia no
   * início da página: vai para o título dela.
   */
  private devolverOFocoPerdido(): void {
    const banca = this.encerramento();
    if (banca === null || this.encerramentoAberto()) return;
    const seletor = `[data-banca="${banca.identificacao.local.bancaId}"] button`;
    const devolver = () => {
      if (document.activeElement !== document.body) return;
      this.host.nativeElement.querySelector<HTMLElement>(seletor)?.focus();
    };
    afterNextRender(devolver, { injector: this.injector });
  }
}
