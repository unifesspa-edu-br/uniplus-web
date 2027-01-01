import { SituacaoDaAprovacaoCodigo } from '@uniplus/shared-data/configuracao';
import { DecidirProtecaoDoCatalogoRequestDecisao } from '@uniplus/shared-data/configuracao';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { TemPermissaoDirective } from '@uniplus/shared-auth/components';
import {
  type CadastroDoCatalogo,
  type DetalheDaProtecaoDoCatalogoDto,
  type ItemDaProtecaoDoCatalogoDto,
} from '@uniplus/shared-data/configuracao';
import {
  acompanharLeitura,
  AlertComponent,
  DrawerComponent,
  FalhaDeLeituraComponent,
  SegmentedComponent,
  SpinnerComponent,
  type UiSegmentedOption,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { CatalogoCategoriasDocumento } from '../../shared/categorias-documento';
import { RecusaDaLeituraComponent } from '../../shared/recusa-da-leitura';
import { ProtecaoDoCatalogoStore } from './protecao-do-catalogo.store';
import { DecisoesDaProtecaoComponent } from './decisoes-da-protecao.component';
import { DecisaoDaProtecaoDialogoComponent } from './decisao-da-protecao-dialogo.component';
import { EdicaoDaProtecaoDoCatalogo } from './edicao-da-protecao-do-catalogo';
import { ProtecaoDoCatalogoListaComponent } from './protecao-do-catalogo-lista.component';
import { ItemDaProtecaoDetalheComponent } from './item-da-protecao-detalhe.component';
import { HistoricoDasManifestacoesComponent } from '../../shared/protecao-do-catalogo/historico-das-manifestacoes.component';
import { ManifestacaoDoItem } from './manifestacao-do-item';
import { ManifestacaoDoItemComponent } from './manifestacao-do-item.component';
import { ManifestacoesDaProtecaoComponent } from '../../shared/protecao-do-catalogo/manifestacoes-da-protecao.component';

type Aba = 'aguardando' | 'decisoes';

/** Os filtros da aba das decisões, que a troca de aba tira da URL. */
const FILTROS_DAS_DECISOES_LIMPOS = {
  ato: null,
  cadastro: null,
  de: null,
  ate: null,
  busca: null,
  minhas: null,
} as const;

const ABAS: readonly UiSegmentedOption<Aba>[] = [
  { value: 'aguardando', label: 'Aguardando decisão' },
  { value: 'decisoes', label: 'Decisões' },
];

/**
 * A aprovação da proteção de dados do catálogo: lista o que o administrador enviou na solicitação e
 * abre cada item num drawer com o que ele é, para a proteção de dados aprovar, recomendar ajuste ou
 * devolver. A decisão vale sobre a proteção que a tela mostrou: se o item foi editado depois, a API
 * recusa e a lista é relida.
 */
@Component({
  selector: 'cfg-protecao-do-catalogo-page',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    FalhaDeLeituraComponent,
    TemPermissaoDirective,
    AlertComponent,
    DecisoesDaProtecaoComponent,
    DecisaoDaProtecaoDialogoComponent,
    ItemDaProtecaoDetalheComponent,
    HistoricoDasManifestacoesComponent,
    ManifestacaoDoItemComponent,
    ManifestacoesDaProtecaoComponent,
    ProtecaoDoCatalogoListaComponent,
    DrawerComponent,
    SegmentedComponent,
    RecusaDaLeituraComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './protecao-do-catalogo.page.html',
  host: { class: 'cfg-page' },
  providers: [ProtecaoDoCatalogoStore, EdicaoDaProtecaoDoCatalogo, ManifestacaoDoItem],
})
export class ProtecaoDoCatalogoPage {
  protected readonly codigosDaSituacao = SituacaoDaAprovacaoCodigo;
  protected readonly decisoes = DecidirProtecaoDoCatalogoRequestDecisao;
  protected readonly edicao = inject(EdicaoDaProtecaoDoCatalogo);
  protected readonly manifestacao = inject(ManifestacaoDoItem);
  protected readonly store = inject(ProtecaoDoCatalogoStore);
  protected readonly categorias = inject(CatalogoCategoriasDocumento);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly abas = ABAS;
  /** A aba ativa fica na query string: o link e o botão de voltar levam à mesma aba. */
  protected readonly aba = toSignal(
    this.route.queryParamMap.pipe(
      map((params): Aba => (params.get('aba') === 'decisoes' ? 'decisoes' : 'aguardando')),
    ),
    {
      initialValue:
        this.route.snapshot.queryParamMap.get('aba') === 'decisoes' ? 'decisoes' : 'aguardando',
    },
  );

  protected readonly permissaoDeAprovar = PERMISSAO.configuracao.protecaoDoCatalogoAprovar;
  /** O Gestor de proteção de dados se manifesta, mas não decide: a manifestação tem permissão própria. */
  protected readonly permissaoDeManifestar = PERMISSAO.configuracao.protecaoDoCatalogoManifestar;
  /** O histórico das manifestações é de quem aprova ou consulta, porque a leitura é registrada. */
  protected readonly permissoesDoHistorico = [
    PERMISSAO.configuracao.protecaoDoCatalogoAprovar,
    PERMISSAO.configuracao.protecaoDoCatalogoConsultar,
  ];
  protected readonly cadastroDe = (detalhe: DetalheDaProtecaoDoCatalogoDto): CadastroDoCatalogo =>
    detalhe.tipo;

  protected readonly itens = this.store.itens;
  protected readonly carregando = this.store.carregando;
  protected readonly erroDeCarga = this.store.erroDeCarga;
  protected readonly itemAberto = this.store.itemAberto;
  protected readonly detalhe = this.store.detalhe;
  protected readonly carregandoDetalhe = this.store.carregandoDetalhe;
  protected readonly erroDoDetalhe = this.store.erroDoDetalhe;
  protected readonly naoEncontrado = this.store.naoEncontrado;

  protected readonly leituraDaFila = acompanharLeitura({
    assunto: 'fila',
    falha: this.store.falhaDeCarga,
    pendente: this.store.carregando,
    indisponivel: this.edicao.gravando,
    recusada: computed(() => this.store.recusa() !== null),
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById('cfg-protecao-titulo'),
  });
  protected readonly leituraDoDetalhe = acompanharLeitura({
    assunto: 'detalhe do item',
    falha: this.store.falhaDoDetalhe,
    pendente: this.carregandoDetalhe,
    recusada: this.naoEncontrado,
    recarregar: () => this.store.recarregarDetalhe(),
    destino: () => document.getElementById('cfg-protecao-dados-do-item'),
    registro: this.store.itemAbertoId,
  });

  constructor() {
    effect(() => {
      if (this.aba() === 'aguardando') untracked(() => this.store.carregar());
    });
  }

  /** Cada aba abre no seu estado inicial: trocar de aba tira da URL os filtros da outra. */
  protected trocarAba(aba: Aba | null): void {
    if (aba === null || aba === this.aba()) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...FILTROS_DAS_DECISOES_LIMPOS, aba: aba === 'decisoes' ? 'decisoes' : null },
      queryParamsHandling: 'merge',
    });
  }

  protected abrirDetalhe(item: ItemDaProtecaoDoCatalogoDto): void {
    if (item.tipo === 'TIPO_DOCUMENTO') this.categorias.garantirCarregado();
    this.edicao.abrirDetalhe(item);
  }
}
