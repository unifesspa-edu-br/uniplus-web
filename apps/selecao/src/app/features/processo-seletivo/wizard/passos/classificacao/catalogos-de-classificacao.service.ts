import { TipoRegraCodigo } from '@uniplus/shared-data/selecao';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ObservedValueOf, Subscription, catchError, finalize, forkJoin, of } from 'rxjs';
import { ApiResult, coletarPaginas, isApiOk, ProblemI18nService } from '@uniplus/shared-core/http';
import { acompanharLeitura } from '@uniplus/shared-ui/components';
import {
  AreaPesoAreaEnemDto,
  PesoAreaEnemDto,
  PesosEnemApi,
} from '@uniplus/shared-data/configuracao';
import { RegraCatalogoDto, RegrasCatalogoApi } from '@uniplus/shared-data/selecao';

import { tituloDoPasso } from '../../shared/titulo-do-passo';

const TIPO_REGRA_CALCULO = TipoRegraCodigo.REGRA_CALCULO;
const TIPO_REGRA_ARREDONDAMENTO = TipoRegraCodigo.REGRA_ARREDONDAMENTO;
const TIPO_REGRA_ORDEM_ALOCACAO = TipoRegraCodigo.REGRA_ORDEM_ALOCACAO;
const TIPO_REGRA_ELIMINACAO = TipoRegraCodigo.REGRA_ELIMINACAO;
const TIPO_REGRA_FADA = TipoRegraCodigo.REGRA_FADA;
const TIPO_CRITERIO_DESEMPATE = TipoRegraCodigo.CRITERIO_DESEMPATE;

const COMPARADOR_DE_RESOLUCAO = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

function lerCatalogos(
  lerRegras: (tipo: string) => ReturnType<typeof coletarPaginas<RegraCatalogoDto>>,
) {
  return forkJoin({
    calculo: lerRegras(TIPO_REGRA_CALCULO),
    arredondamento: lerRegras(TIPO_REGRA_ARREDONDAMENTO),
    ordemAlocacao: lerRegras(TIPO_REGRA_ORDEM_ALOCACAO),
    eliminacao: lerRegras(TIPO_REGRA_ELIMINACAO),
    fada: lerRegras(TIPO_REGRA_FADA),
    desempate: lerRegras(TIPO_CRITERIO_DESEMPATE),
  });
}

interface LeituraDosPesos {
  readonly linhas: ApiResult<readonly PesoAreaEnemDto[]>;
  readonly areas: ApiResult<readonly AreaPesoAreaEnemDto[]> | null;
}

type CatalogosLidos = ObservedValueOf<ReturnType<typeof lerCatalogos>>;

type CatalogosValidos = {
  [K in keyof CatalogosLidos]: Extract<CatalogosLidos[K], { ok: true }>;
};

function catalogosValidos(catalogos: CatalogosLidos): catalogos is CatalogosValidos {
  return (
    isApiOk(catalogos.calculo) &&
    isApiOk(catalogos.arredondamento) &&
    isApiOk(catalogos.ordemAlocacao) &&
    isApiOk(catalogos.eliminacao) &&
    isApiOk(catalogos.fada) &&
    isApiOk(catalogos.desempate)
  );
}

/**
 * Catálogos que os passos de Fórmula, Eliminação, FADA e Desempate
 * referenciam — as seis dimensões de regra que compõem a classificação do
 * processo (UNI-REQ-0482). Todas do mesmo `rol_de_regras` versionado que o
 * Cronograma já consulta para o algoritmo de contagem, então o formato de
 * carregamento é o mesmo: por cursor até o fim, porque um seletor só sabe o
 * que oferecer quando conhece todas as opções.
 *
 * Vive na página do wizard, não num passo: os quatro passos leem os mesmos
 * catálogos, e uma instância por passo os baixaria quatro vezes para
 * responder a mesma coisa.
 *
 * Também guarda o cadastro de Peso por Área, de onde a Fórmula tira a resolução do ENEM e a
 * Eliminação confere, antes de gravar, se a resolução escolhida ainda existe. Esse cadastro só é
 * baixado quando a classificação passa a exigir a resolução, e cada leitura leva a `marca` de
 * quem a pediu — a versão da classificação lida do processo. Quem julga pelo cadastro compara a
 * marca com a versão atual; as linhas de uma marca anterior só servem de prévia. A lista canônica
 * das áreas é estática: lida uma vez, quando dá certo.
 */
@Injectable()
export class CatalogosDeClassificacao {
  private readonly regrasApi = inject(RegrasCatalogoApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly problemI18n = inject(ProblemI18nService);

  readonly regrasCalculo = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasArredondamento = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasOrdemAlocacao = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasEliminacao = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasFada = signal<readonly RegraCatalogoDto[]>([]);
  readonly criteriosDesempate = signal<readonly RegraCatalogoDto[]>([]);

  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  /** A leitura dos seis catálogos de regras, uma só para os passos que os usam. */
  readonly leitura = acompanharLeitura({
    falha: this.erro,
    pendente: this.carregando,
    recarregar: () => this.carregar(),
    destino: tituloDoPasso,
  });

  /** As linhas vivas do cadastro de Peso por Área — uma por resolução e grupo de área. */
  readonly pesosAreaEnem = signal<readonly PesoAreaEnemDto[]>([]);
  /** As áreas do ENEM na ordem canônica do cadastro — a ordem das colunas de qualquer quadro. */
  readonly areasEnem = signal<readonly AreaPesoAreaEnemDto[]>([]);
  readonly pesosCarregando = signal(false);
  /** A marca da última leitura que deu certo, ou `-1` sem leitura para o processo atual. */
  readonly pesosLidosNaMarca = signal(-1);
  /**
   * Cada leitura é numerada quando é pedida: uma leitura é posterior a um fato quando foi pedida
   * depois dele, e não quando a resposta chega depois. `pesosLeituraPedida` é o número da última
   * pedida; `pesosLidosNaLeitura`, o da última que deu certo.
   */
  readonly pesosLeituraPedida = signal(0);
  readonly pesosLidosNaLeitura = signal(0);
  /** O aviso da falha de leitura do cadastro; a nova tentativa que falha de novo é dita por quem a pede. */
  readonly pesosErro = signal<string | null>(null);

  /**
   * As resoluções do cadastro, cada uma uma vez — o que o processo escolhe é a resolução inteira.
   */
  readonly resolucoesPesoAreaEnem = computed(() => {
    const unicas = new Set(this.pesosAreaEnem().map((linha) => linha.resolucao));
    return [...unicas].sort((a, b) => COMPARADOR_DE_RESOLUCAO.compare(a, b));
  });

  private readonly pesosApi = inject(PesosEnemApi);
  private marcaPedida = -1;
  private leituraDosPesos: Subscription | null = null;
  private readonly aoLerPendentes: (() => void)[] = [];
  private areasLidas = false;
  private areasBuscando = false;

  /**
   * Já buscou, ou está buscando. Fórmula, Eliminação, FADA e Desempate pedem
   * o carregamento ao nascer; sem a guarda, cada abertura do editor faria a
   * mesma rodada de requisições quatro vezes.
   */
  private buscaIniciada = false;

  carregar(): void {
    if (this.buscaIniciada) return;
    this.buscaIniciada = true;
    this.carregando.set(true);
    this.erro.set(null);

    lerCatalogos((tipo) => this.lerRegras(tipo))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultados) => this.guardarCatalogos(resultados),
        error: (erro: unknown) => this.anunciarErro(erro),
      });
  }

  private lerRegras(tipo: string) {
    return coletarPaginas((cursor) => this.regrasApi.listar({ tipo, cursor }));
  }

  private guardarCatalogos(resultados: CatalogosLidos): void {
    if (!catalogosValidos(resultados)) {
      this.anunciarErro(Object.values(resultados).find((item) => !item.ok));
      return;
    }
    const { calculo, arredondamento, ordemAlocacao, eliminacao, fada, desempate } = resultados;
    this.regrasCalculo.set(calculo.data);
    this.regrasArredondamento.set(arredondamento.data);
    this.regrasOrdemAlocacao.set(ordemAlocacao.data);
    this.regrasEliminacao.set(eliminacao.data);
    this.regrasFada.set(fada.data);
    this.criteriosDesempate.set(desempate.data);
    this.carregando.set(false);
  }

  /** Lê o cadastro para a `marca` informada, se nenhuma leitura dela, ou posterior, já foi pedida. */
  garantirPesosAreaEnem(marca: number): void {
    if (this.marcaPedida >= marca) return;
    this.buscarPesosAreaEnem(marca);
  }

  /**
   * O editor passou a tratar de outro processo: a lista, as falhas, a leitura em curso e as marcas
   * eram do anterior e não servem de prova nem de aviso para este.
   */
  esquecerPesosAreaEnem(): void {
    this.leituraDosPesos?.unsubscribe();
    this.leituraDosPesos = null;
    this.marcaPedida = -1;
    this.aoLerPendentes.length = 0;
    this.pesosAreaEnem.set([]);
    this.pesosLidosNaMarca.set(-1);
    this.pesosErro.set(null);
    this.pesosCarregando.set(false);
  }

  /**
   * Lê o cadastro de novo — depois de uma falha, ou porque o operador mudou o cadastro em outra
   * aba. Não reinicia uma leitura que ainda corre. `aoLer` só roda quando a leitura dá certo.
   */
  recarregarPesosAreaEnem(marca: number, aoLer?: () => void): void {
    if (this.pesosCarregando()) return;
    this.buscarPesosAreaEnem(marca, aoLer);
  }

  /**
   * Só a lista canônica das áreas — para quem mostra a cópia congelada sem precisar do cadastro.
   */
  garantirAreasEnem(): void {
    if (this.areasLidas || this.areasBuscando) return;
    this.areasBuscando = true;
    this.pesosApi
      .listarAreas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (areas) => {
          this.areasBuscando = false;
          if (isApiOk(areas)) this.guardarAreas(areas.data);
        },
        error: () => (this.areasBuscando = false),
      });
  }

  /**
   * Uma leitura nova substitui a que estiver em curso: a resposta da substituída não chega. Quem
   * esperava a substituída (`aoLer`) passa a esperar a nova, que também relê o cadastro.
   *
   * A lista canônica das áreas só ordena as colunas: se ela falhar, a leitura do cadastro vale do
   * mesmo jeito, as colunas ficam na ordem de chegada, e a lista é pedida de novo na próxima.
   */
  private buscarPesosAreaEnem(marca: number, aoLer?: () => void): void {
    this.marcaPedida = Math.max(this.marcaPedida, marca);
    const numero = this.pesosLeituraPedida() + 1;
    this.pesosLeituraPedida.set(numero);
    this.pesosCarregando.set(true);
    if (aoLer) this.aoLerPendentes.push(aoLer);

    this.leituraDosPesos?.unsubscribe();
    const pedeAreas = !this.areasLidas && !this.areasBuscando;
    if (pedeAreas) this.areasBuscando = true;
    this.acompanharLeituraDosPesos(marca, numero, pedeAreas);
  }

  private acompanharLeituraDosPesos(marca: number, numero: number, pedeAreas: boolean): void {
    let leuAsLinhas = false;
    this.leituraDosPesos = this.consultarPesosEAreas(pedeAreas)
      .pipe(
        finalize(() => this.encerrarLeituraDasAreas(pedeAreas, leuAsLinhas)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (leitura) => {
          leuAsLinhas = this.guardarPesosLidos(leitura, marca, numero);
        },
        error: (erro: unknown) => this.anunciarFalhaDosPesos(erro),
      });
  }

  private consultarPesosEAreas(pedeAreas: boolean) {
    return forkJoin({
      linhas: coletarPaginas((cursor) => this.pesosApi.listar({ cursor, direction: 'next' })),
      areas: pedeAreas ? this.pesosApi.listarAreas().pipe(catchError(() => of(null))) : of(null),
    });
  }

  private encerrarLeituraDasAreas(pediuAreas: boolean, leuAsLinhas: boolean): void {
    if (pediuAreas) this.areasBuscando = false;
    if (leuAsLinhas && !this.areasLidas) this.garantirAreasEnem();
  }

  /** Guarda o que a leitura trouxe e diz se as linhas do cadastro vieram. */
  private guardarPesosLidos(
    { linhas, areas }: LeituraDosPesos,
    marca: number,
    numero: number,
  ): boolean {
    // A lista das áreas vale por si: a falha das linhas não a descarta.
    if (areas !== null && isApiOk(areas)) this.guardarAreas(areas.data);
    if (!isApiOk(linhas)) {
      this.anunciarFalhaDosPesos(linhas);
      return false;
    }
    this.registrarPesosLidos(linhas.data, marca, numero);
    return true;
  }

  private registrarPesosLidos(
    linhas: readonly PesoAreaEnemDto[],
    marca: number,
    numero: number,
  ): void {
    this.pesosAreaEnem.set(linhas);
    this.pesosLidosNaMarca.set(marca);
    this.pesosLidosNaLeitura.set(numero);
    this.pesosErro.set(null);
    this.pesosCarregando.set(false);
    this.executarAcoesAposLeitura();
  }

  private executarAcoesAposLeitura(): void {
    const pendentes = this.aoLerPendentes.splice(0);
    pendentes.forEach((depoisDeLer) => depoisDeLer());
  }

  private guardarAreas(areas: readonly AreaPesoAreaEnemDto[]): void {
    this.areasEnem.set(areas);
    this.areasLidas = true;
  }

  private anunciarFalhaDosPesos(erro: unknown): void {
    this.aoLerPendentes.length = 0;
    this.pesosErro.set(this.problemI18n.mensagemDaFalha(erro));
    this.pesosCarregando.set(false);
  }

  private anunciarErro(erro: unknown): void {
    // Libera a guarda: o que impediu a rodada anterior pode ter passado, e a
    // tela precisa de um caminho de volta que não seja recarregar a página.
    this.buscaIniciada = false;
    this.erro.set(this.problemI18n.mensagemDaFalha(erro));
    this.carregando.set(false);
  }
}
