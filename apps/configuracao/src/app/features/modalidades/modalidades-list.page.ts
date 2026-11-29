import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { descreverVinculo, resolverVinculo } from '@uniplus/shared-core/http';
import { map } from 'rxjs';
import { codigoComNome } from '@uniplus/shared-utils';
import { ModalidadeDto, VocabulariosDeConfiguracaoApi } from '@uniplus/shared-data/configuracao';
import { fatosParaLeitura, resumoDaRegra } from '@uniplus/shared-inscricao/formulario';
import {
  acompanharLeitura,
  AlertComponent,
  DialogComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  type UiFilterChipOption,
  type UiFiltroAtivo,
} from '@uniplus/shared-ui/components';

import { condicoesDaResposta } from '../../shared/contrato';
import { RecusaDaLeituraComponent } from '../../shared/recusa-da-leitura';
import { contarPorNatureza, filtrarModalidades } from './modalidades-filtro';
import { ModalidadesFiltrosComponent } from './modalidades-filtros.component';
import { ModalidadesListaComponent } from './modalidades-lista.component';
import { ModalidadesTabelaComponent } from './modalidades-tabela.component';
import { EdicaoDasModalidades } from './edicao-das-modalidades';
import { ModalidadesStore } from './modalidades.store';

const MENSAGEM_DO_CATALOGO =
  'Sem todas as modalidades, a busca, o filtro de natureza e a coluna “Referenciada por” não funcionam.';

/** O que a lista exibe, decidido num lugar só: a página lida ou o catálogo inteiro. */
interface VisaoDaLista {
  readonly linhas: readonly ModalidadeDto[];
  /** `null` quando ainda não há como contar (catálogo pendente ou com falha). */
  readonly total: number | null;
  readonly loading: boolean;
  readonly erro: string | null;
  readonly aguardandoCatalogo: boolean;
}

@Component({
  selector: 'cfg-modalidades-list-page',
  providers: [ModalidadesStore, EdicaoDasModalidades],
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    RecusaDaLeituraComponent,
    ModalidadesFiltrosComponent,
    ModalidadesListaComponent,
    ModalidadesTabelaComponent,
    AlertComponent,
    DialogComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modalidades-list.page.html',
  host: { class: 'cfg-page' },
})
export class ModalidadesListPage {
  private readonly store = inject(ModalidadesStore);
  private readonly naturezas = toSignal(
    inject(VocabulariosDeConfiguracaoApi)
      .listar('naturezas-legais')
      .pipe(map((resultado) => (resultado.ok ? resultado.data : []))),
    { initialValue: [] },
  );
  private readonly edicao = inject(EdicaoDasModalidades);
  private readonly injector = inject(Injector);
  private readonly entendi = viewChild<ElementRef<HTMLButtonElement>>('entendi');

  protected readonly busca = signal('');
  protected readonly naturezaSelecionada = signal<string | null>(null);
  protected readonly filtrosAtivos = computed<readonly UiFiltroAtivo[]>(() => {
    const natureza = this.naturezaSelecionada();
    if (natureza === null) {
      return [];
    }
    const rotulo = this.naturezas().find((n) => n.codigo === natureza)?.rotulo;
    return rotulo === undefined ? [] : [{ nome: 'Natureza', valor: rotulo }];
  });
  protected readonly dialogAberto = this.edicao.dialogAberto;
  protected readonly removendo = this.edicao.removendo;
  protected readonly anuncio = this.edicao.anuncio;
  protected readonly modalidadeParaRemover = this.edicao.modalidadeParaRemover;
  /** Bloqueio autoritativo do servidor (409) além do pré-cheque client-side. */
  protected readonly bloqueioServidor = this.edicao.bloqueioServidor;
  /** Mensagem do `ProblemDetails` do 409 — usada quando a referência viva não está na lista carregada. */
  protected readonly mensagemBloqueioServidor = this.edicao.mensagemBloqueioServidor;
  protected readonly tituloDoBloqueio = this.edicao.tituloDoBloqueio;
  /** Alternativa quando o servidor bloqueia sem título e o mapa reverso local está vazio. */
  protected readonly mensagemBloqueioPadrao =
    'Esta modalidade não pode ser removida porque outra modalidade viva a referencia. ' +
    'Ajuste ou remova essas referências antes de removê-la.';

  private readonly todas = this.store.todasAsModalidades;
  /** O catálogo inteiro chegou: sem isso, busca, filtro e referências não têm base completa. */
  private readonly catalogoPronto = computed(() => !this.todas.pendente() && !this.todas.comErro());

  protected readonly temFiltroAtivo = computed(
    () => this.busca().trim().length > 0 || this.naturezaSelecionada() !== null,
  );

  /** O que a lista mostra: a página lida, ou o catálogo inteiro quando há busca ou filtro. */
  protected readonly visao = computed<VisaoDaLista>(() => {
    if (!this.temFiltroAtivo()) return this.visaoDaPagina();
    return this.catalogoPronto() ? this.visaoDoCatalogo() : this.visaoSemCatalogo();
  });
  protected readonly paginaVisivel = computed(() => !this.temFiltroAtivo());
  protected readonly temAnterior = computed(() => this.store.anterior() !== null);
  protected readonly proximaPagina = this.store.proximaPagina.bind(this.store);
  protected readonly paginaAnterior = this.store.paginaAnterior.bind(this.store);
  protected readonly temProximo = computed(() => this.store.proximo() !== null);

  /**
   * Mapa reverso código → modalidades vivas que o referenciam (origem/destino/par/
   * alternativa), sobre o catálogo inteiro; `null` enquanto ele não chegou ou se a leitura
   * falhou, para a tela nunca afirmar "Nenhuma". É uma DICA de UX; o servidor decide (409).
   */
  protected readonly referenciasReversas = computed(() =>
    this.catalogoPronto() ? referenciasReversas(this.todas.opcoes()) : null,
  );
  protected readonly situacaoDasReferencias = computed(() =>
    descreverVinculo(resolverVinculo(this.todas, undefined, () => '')),
  );

  protected readonly codigoComNome = codigoComNome;
  protected readonly rotulos = computed<ReadonlyMap<string, string>>(
    () => new Map(this.todas.opcoes().map((m) => [m.codigo, codigoComNome(m.codigo, m.nome)])),
  );

  /** Com busca ou filtro e o catálogo lido, cada natureza conta sobre o catálogo filtrado só pela busca. */
  protected readonly chipsNatureza = computed<readonly UiFilterChipOption[]>(() => {
    const contagem =
      this.temFiltroAtivo() && this.catalogoPronto()
        ? contarPorNatureza(this.todas.opcoes(), this.busca())
        : null;
    return this.naturezas().map((n) => ({
      value: n.codigo,
      label: n.rotulo,
      ...(contagem === null ? {} : { count: contagem.get(n.codigo) ?? 0 }),
    }));
  });

  /** A regra de aplicabilidade de cada modalidade numa linha. */
  protected readonly quemConcorre = computed<ReadonlyMap<string, string>>(() => {
    const catalogo = this.store.fatos();
    const fatos = catalogo === null ? null : fatosParaLeitura(catalogo);
    return new Map(
      this.visao().linhas.map((m) => [
        m.id,
        resumoDaRegra(condicoesDaResposta(m.regraDeAplicabilidade), fatos),
      ]),
    );
  });

  protected readonly remocaoBloqueada = computed(() => {
    if (this.bloqueioServidor()) return true;
    const alvo = this.modalidadeParaRemover();
    return alvo !== null && (this.referenciasReversas()?.get(alvo.codigo)?.length ?? 0) > 0;
  });

  protected readonly leitura = acompanharLeitura({
    assunto: 'modalidades',
    falha: this.store.mensagemDeErro,
    pendente: this.store.carregando,
    indisponivel: this.removendo,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById('cfg-modalidades-title'),
  });

  /** Sem o catálogo inteiro, a busca, o filtro e os nomes de outras páginas não funcionam. */
  protected readonly leituraDoCatalogo = acompanharLeitura({
    assunto: 'todas as modalidades',
    falha: computed(() => (this.todas.comErro() ? MENSAGEM_DO_CATALOGO : null)),
    pendente: this.todas.pendente,
    recarregar: () => this.todas.recarregar(),
    destino: () => document.getElementById('cfg-modalidades-title'),
  });

  /** Os fatos nomeiam as condições da coluna "Quem concorre"; sem eles a linha diz só que há condições. */
  protected readonly leituraDosFatos = acompanharLeitura({
    assunto: 'fatos',
    falha: this.store.falhaDosFatos,
    pendente: this.store.catalogo.isLoading,
    recusada: computed(() => this.store.recusaDosFatos() !== null),
    recarregar: () => this.store.catalogo.reload(),
    destino: () => document.getElementById('cfg-modalidades-title'),
  });
  protected readonly recusaDosFatos = this.store.recusaDosFatos;

  /** A linha da modalidade cuja remoção corre, para sinalizá-la. */
  protected readonly removendoId = computed(() =>
    this.removendo() ? (this.modalidadeParaRemover()?.id ?? null) : null,
  );

  constructor() {
    effect(() => {
      if (this.bloqueioServidor()) {
        afterNextRender(() => this.entendi()?.nativeElement.focus(), { injector: this.injector });
      }
    });
  }

  private visaoDaPagina(): VisaoDaLista {
    const linhas = this.store.modalidades();
    const { carregando, mensagemDeErro } = this.store;
    return {
      linhas,
      total: linhas.length,
      loading: carregando(),
      erro: mensagemDeErro(),
      aguardandoCatalogo: false,
    };
  }

  private visaoDoCatalogo(): VisaoDaLista {
    const linhas = filtrarModalidades(
      this.todas.opcoes(),
      this.busca(),
      this.naturezaSelecionada(),
    );
    return { linhas, total: linhas.length, loading: false, erro: null, aguardandoCatalogo: false };
  }

  /** O catálogo ainda vem ou falhou: sem linhas e sem total, para não afirmar o que não se sabe. */
  private visaoSemCatalogo(): VisaoDaLista {
    const pendente = this.todas.pendente();
    return { linhas: [], total: null, loading: pendente, erro: null, aguardandoCatalogo: pendente };
  }

  protected referenciadaPor(codigo: string): readonly ModalidadeDto[] {
    return this.referenciasReversas()?.get(codigo) ?? [];
  }

  protected limparFiltros(): void {
    this.busca.set('');
    this.naturezaSelecionada.set(null);
  }

  protected pedirRemocao(m: ModalidadeDto): void {
    if (this.removendo()) return;
    this.modalidadeParaRemover.set(m);
    this.bloqueioServidor.set(false);
    this.mensagemBloqueioServidor.set(null);
    this.anuncio.set('');
    this.dialogAberto.set(true);
  }

  protected aoFecharDialog(): void {
    this.modalidadeParaRemover.set(null);
    this.bloqueioServidor.set(false);
    this.mensagemBloqueioServidor.set(null);
  }

  protected fecharBloqueio(): void {
    if (this.removendo()) return;
    this.dialogAberto.set(false);
  }

  protected removerConfirmado(): void {
    const alvo = this.modalidadeParaRemover();
    if (alvo === null || this.remocaoBloqueada()) return;
    this.edicao.remover(alvo);
  }
}

function alvosDaModalidade(m: ModalidadeDto): readonly string[] {
  const alvos = [
    m.composicaoOrigem,
    m.remanejamento?.destino,
    m.remanejamento?.par,
    m.remanejamento?.fallback,
  ];
  return alvos.filter((alvo): alvo is string => !!alvo && alvo !== m.codigo);
}

function referenciasReversas(modalidades: readonly ModalidadeDto[]): Map<string, ModalidadeDto[]> {
  const mapa = new Map<string, ModalidadeDto[]>();
  for (const m of modalidades) {
    for (const alvo of alvosDaModalidade(m)) {
      const lista = mapa.get(alvo) ?? [];
      if (!lista.some((x) => x.id === m.id)) lista.push(m);
      mapa.set(alvo, lista);
    }
  }
  return mapa;
}
