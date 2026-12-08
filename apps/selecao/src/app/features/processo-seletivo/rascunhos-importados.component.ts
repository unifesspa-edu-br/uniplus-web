import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  useCursorObsoletoRecovery,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { UnidadesApi, type UnidadeDto } from '@uniplus/shared-data/organizacao';
import {
  RascunhosDeProcessosSeletivosApi,
  type RascunhoDeProcessoSeletivoResumoDto,
} from '@uniplus/shared-data/selecao';
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  ListFooterComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { PaginacaoPorCursor } from './paginacao-por-cursor';
import { FalhaDaApiComponent } from './recusas-do-documento/falha-da-api.component';
import { instanteLegivel } from './wizard/shared/fuso-institucional';

@Component({
  selector: 'sel-rascunhos-importados',
  standalone: true,
  imports: [RouterLink, ListFooterComponent, TagComponent, FalhaDaApiComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rascunhos-importados.component.html',
})
export class RascunhosImportadosComponent {
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly unidadesApi = inject(UnidadesApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly paginacao = new PaginacaoPorCursor();
  protected readonly itens = signal<readonly RascunhoDeProcessoSeletivoResumoDto[]>([]);
  protected readonly unidades = signal<ReadonlyMap<string, UnidadeDto>>(new Map());
  private readonly falhasLista = signal<readonly ProblemDetails[]>([]);
  private readonly falhasUnidades = signal<ReadonlyMap<string, readonly ProblemDetails[]>>(
    new Map(),
  );
  private readonly unidadesEmLeitura = new Set<string>();
  protected readonly falhas = computed(() => [
    ...this.falhasLista(),
    ...[...this.falhasUnidades().values()].flat(),
  ]);
  protected readonly listaMudou = signal(false);
  private readonly problema = signal<ProblemDetails | null>(null);
  private tentandoNovamente = false;
  protected readonly carregando = signal(false);
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly instanteLegivel = instanteLegivel;

  constructor() {
    useCursorObsoletoRecovery({
      problem: this.problema,
      pagina: this.paginacao.pagina,
      reiniciarPagina: () => {
        this.paginacao.reiniciar();
        this.carregar();
      },
      aoRecuperar: () => undefined,
    });
    this.carregar();
  }

  protected carregar(): void {
    if (this.carregando()) return;
    const pagina = this.paginacao.pagina();
    this.carregando.set(true);
    this.problema.set(null);
    this.api
      .listar({
        cursor: pagina?.cursor,
        direction: pagina?.direction,
        limit: pagina ? undefined : this.paginacao.limite(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.receber(resultado));
  }

  private receber(resultado: ApiResult<readonly RascunhoDeProcessoSeletivoResumoDto[]>): void {
    this.carregando.set(false);
    if (!resultado.ok) {
      this.receberFalhaLista(resultado.problem);
      return;
    }
    if (resultado.data.length === 0 && this.paginacao.pagina()) return this.voltarAoInicio();
    if (this.tentandoNovamente) this.falhasLista.set([]);
    this.tentandoNovamente = false;
    this.itens.set(resultado.data);
    this.paginacao.atualizar(resultado.headers.get('Link'));
    this.carregarUnidades(resultado.data);
  }

  private receberFalhaLista(problema: ProblemDetails): void {
    this.tentandoNovamente = false;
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
    if (this.unidadesEmLeitura.has(identificador)) return;
    this.unidadesEmLeitura.add(identificador);
    this.unidadesApi
      .obter(identificador)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.receberUnidade(identificador, resultado));
  }

  private receberUnidade(identificador: string, resultado: ApiResult<UnidadeDto>): void {
    this.unidadesEmLeitura.delete(identificador);
    const falhas = new Map(this.falhasUnidades());
    if (resultado.ok) {
      this.unidades.update((unidades) => new Map(unidades).set(identificador, resultado.data));
      falhas.delete(identificador);
    } else {
      falhas.set(identificador, [...(falhas.get(identificador) ?? []), resultado.problem]);
    }
    this.falhasUnidades.set(falhas);
  }

  protected tentarNovamente(): void {
    for (const identificador of this.falhasUnidades().keys()) this.carregarUnidade(identificador);
    if (this.falhasLista().length > 0) {
      this.tentandoNovamente = true;
      this.carregar();
    }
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
