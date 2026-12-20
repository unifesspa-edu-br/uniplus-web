import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  computed,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  useCursorObsoletoRecovery,
  textoDoServidorPodeSerExibido,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { UnidadesApi, type UnidadeDto } from '@uniplus/shared-data/organizacao';
import {
  RascunhosDeProcessosSeletivosApi,
  type RascunhoDeProcessoSeletivoResumoDto,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  focarEmAlgum,
  SituacaoDaNovaTentativaComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  ListFooterComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { chaveDaRecusa } from './chave-da-recusa';
import {
  MOTIVO_DA_LEITURA_DOS_PROCESSOS_IMPORTADOS,
  MOTIVO_DA_CARGA_DOS_PROCESSOS_IMPORTADOS,
} from './motivos-dos-processos-importados';
import { MotivoDaIndisponibilidadeComponent } from './wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { PaginacaoPorCursor } from './paginacao-por-cursor';
import { FalhaDaApiComponent } from './recusas-do-documento/falha-da-api.component';
import { instanteLegivel } from './wizard/shared/fuso-institucional';

function semAvisosRepetidos(falhas: readonly ProblemDetails[]): readonly ProblemDetails[] {
  // Fora do Uni+, todas mostram a mesma mensagem: um aviso só.
  const porAviso = falhas.map(
    (falha) => [textoDoServidorPodeSerExibido(falha) ? chaveDaRecusa(falha) : null, falha] as const,
  );
  return [...new Map(porAviso).values()];
}

@Component({
  selector: 'sel-rascunhos-importados',
  standalone: true,
  imports: [
    RouterLink,
    MotivoDaIndisponibilidadeComponent,
    ListFooterComponent,
    TagComponent,
    FalhaDaApiComponent,
    SituacaoDaNovaTentativaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rascunhos-importados.component.html',
})
export class RascunhosImportadosComponent {
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly unidadesApi = inject(UnidadesApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly botaoTentarDeNovo =
    viewChild<ElementRef<HTMLButtonElement>>('botaoTentarDeNovo');
  private readonly elemento = inject(ElementRef<HTMLElement>);
  protected readonly motivoDaLeitura = MOTIVO_DA_LEITURA_DOS_PROCESSOS_IMPORTADOS;
  protected readonly motivoDaCarga = MOTIVO_DA_CARGA_DOS_PROCESSOS_IMPORTADOS;
  protected readonly paginacao = new PaginacaoPorCursor();
  protected readonly itens = signal<readonly RascunhoDeProcessoSeletivoResumoDto[]>([]);
  protected readonly unidades = signal<ReadonlyMap<string, UnidadeDto>>(new Map());
  private readonly falhasLista = signal<readonly ProblemDetails[]>([]);
  private readonly falhasUnidades = signal<ReadonlyMap<string, readonly ProblemDetails[]>>(
    new Map(),
  );
  private readonly unidadesEmLeitura = signal<ReadonlySet<string>>(new Set());
  readonly falhaJaAvisada = input<ProblemDetails | null>(null);
  readonly falhaAtualDaLista = signal<ProblemDetails | null>(null);
  protected readonly falhas = computed(() => {
    const avisada = this.falhaJaAvisada();
    const lista = this.falhasLista().filter(
      (falha) => !avisada || chaveDaRecusa(falha) !== chaveDaRecusa(avisada),
    );
    const todas = [...lista, ...[...this.falhasUnidades().values()].flat()];
    return semAvisosRepetidos(todas);
  });
  readonly carregando = signal(false);
  private readonly pendente = computed(
    () => this.carregando() || this.unidadesEmLeitura().size > 0,
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.falhas().length ? 'Falha na leitura' : null)),
    pendente: this.pendente,
    recarregar: () => this.tentarNovamente(),
    destino: () => document.getElementById('rascunhos-importados-titulo'),
    recusada: computed(() => this.falhaJaAvisada() !== null && this.falhas().length === 0),
    assunto: 'processos importados',
  });
  protected readonly listaMudou = signal(false);
  private readonly problema = signal<ProblemDetails | null>(null);
  private tentandoNovamente = false;
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly instanteLegivel = instanteLegivel;

  constructor() {
    this.cuidarDoFocoAoSumirSecao();
    this.cuidarDoFocoAoSumirBotao();
    this.recuperarCursor();
    this.carregar();
  }

  private cuidarDoFocoAoSumirSecao(): void {
    effect(() => {
      if (
        !this.falhaJaAvisada() ||
        this.leitura.visivel() ||
        this.itens().length ||
        this.listaMudou()
      )
        return;
      if (this.elemento.nativeElement.contains(document.activeElement)) {
        this.focarTituloDosProcessos();
      }
    });
  }

  private cuidarDoFocoAoSumirBotao(): void {
    effect(() => {
      if (!this.falhaJaAvisada()) return;
      untracked(() => {
        if (
          !this.leitura.visivel() &&
          this.botaoTentarDeNovo()?.nativeElement === document.activeElement
        )
          this.focarTituloDosProcessos();
      });
    });
  }

  private focarTituloDosProcessos(): void {
    focarEmAlgum(document.getElementById('sel-processos-seletivos-title'));
  }

  private recuperarCursor(): void {
    useCursorObsoletoRecovery({
      problem: this.problema,
      pagina: this.paginacao.pagina,
      reiniciarPagina: () => {
        this.paginacao.reiniciar();
        this.carregar();
      },
      aoRecuperar: () => undefined,
    });
  }

  protected carregar(): void {
    if (this.carregando()) return;
    this.carregando.set(true);
    this.problema.set(null);
    this.api
      .listar(this.paginacao.consulta())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.receber(resultado));
  }

  private receber(resultado: ApiResult<readonly RascunhoDeProcessoSeletivoResumoDto[]>): void {
    this.carregando.set(false);
    if (!resultado.ok) {
      this.receberFalhaLista(resultado.problem);
      return;
    }
    this.falhaAtualDaLista.set(null);
    if (resultado.data.length === 0 && this.paginacao.pagina()) return this.voltarAoInicio();
    if (this.tentandoNovamente) this.falhasLista.set([]);
    this.tentandoNovamente = false;
    this.itens.set(resultado.data);
    this.paginacao.atualizar(resultado.headers.get('Link'));
    this.carregarUnidades(resultado.data);
  }

  private receberFalhaLista(problema: ProblemDetails): void {
    this.tentandoNovamente = false;
    this.falhaAtualDaLista.set(problema);
    this.falhasLista.update((falhas) => [...falhas, problema]);
    this.problema.set(problema);
  }

  private voltarAoInicio(): void {
    this.listaMudou.set(true);
    this.paginacao.reiniciar();
    this.carregar();
  }

  private carregarUnidades(itens: readonly RascunhoDeProcessoSeletivoResumoDto[]): void {
    const identificadores = [...new Set(itens.map((item) => item.unidadeAdministradoraOrigemId))];
    identificadores.forEach((identificador) => this.carregarUnidade(identificador));
  }

  private carregarUnidade(identificador: string): void {
    if (this.unidadesEmLeitura().has(identificador)) return;
    this.unidadesEmLeitura.update((atuais) => new Set(atuais).add(identificador));
    this.unidadesApi
      .obter(identificador)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.receberUnidade(identificador, resultado));
  }

  private receberUnidade(identificador: string, resultado: ApiResult<UnidadeDto>): void {
    this.unidadesEmLeitura.update((atuais) => {
      const proximas = new Set(atuais);
      proximas.delete(identificador);
      return proximas;
    });
    const falhas = new Map(this.falhasUnidades());
    if (resultado.ok) {
      this.unidades.update((unidades) => new Map(unidades).set(identificador, resultado.data));
      falhas.delete(identificador);
    } else {
      falhas.set(identificador, [...(falhas.get(identificador) ?? []), resultado.problem]);
    }
    this.falhasUnidades.set(falhas);
  }

  tentarNovamente(): boolean {
    if (this.pendente()) return false;
    for (const identificador of this.falhasUnidades().keys()) this.carregarUnidade(identificador);
    if (this.falhasLista().length > 0) {
      this.tentandoNovamente = true;
      this.carregar();
    }
    return true;
  }

  protected navegar(direcao: 'anterior' | 'proximo'): void {
    if (this.carregando()) return;
    const mudou = direcao === 'anterior' ? this.paginacao.voltar() : this.paginacao.avancar();
    if (mudou) this.carregar();
  }

  protected trocarLimite(valor: number | null): void {
    if (!this.carregando() && this.paginacao.trocarLimite(valor)) this.carregar();
  }
}
