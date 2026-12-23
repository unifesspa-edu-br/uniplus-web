import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  CausaDaPendenciaDoCalculoCodigo,
  SELECAO_BASE_PATH,
  pendenciasDoCalculoRequest,
  type PendenciaDaInscricaoNoCalculoDto,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  RecusaDoCampoComponent,
  SelectComponent,
  type UiSelectOption,
} from '@uniplus/shared-ui/components';

import { rotaDoAcompanhamento } from '../../acompanhamento/processo/aba-do-processo';
import { ListaDeInscricoesPorCursor } from '../../inscricoes/lista-de-inscricoes-por-cursor';
import { CAUSAS_DA_PENDENCIA, causaDoEndereco } from '../causas-da-pendencia';
import {
  anuncioDaConsulta,
  falhaDaConsulta,
  recusasDaConsulta,
  vistaDaConsulta,
} from './consulta-das-pendencias';
import { TabelaDasPendenciasComponent } from './tabela-das-pendencias.component';

/**
 * As inscrições que impedem o cálculo da classificação de um item do edital, uma causa por vez. A
 * causa vem do endereço (`?causa=`); a tela não diz se o cálculo já pode ser feito.
 */
@Component({
  selector: 'sel-pendencias-do-calculo',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    PageHeaderComponent,
    ReactiveFormsModule,
    RecusaDoCampoComponent,
    RouterLink,
    SelectComponent,
    TabelaDasPendenciasComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pendencias-do-calculo.page.html',
  styleUrl: './pendencias-do-calculo.page.css',
})
export class PendenciasDoCalculoPage {
  readonly id = input.required<string>();
  readonly produtoId = input.required<string>();
  /** O `?causa=` do endereço. */
  readonly causa = input<string>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly usuario = inject(UserContextService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  protected readonly causaEscolhida = computed(() => causaDoEndereco(this.causa()));
  protected readonly textos = computed(() => {
    const causa = this.causaEscolhida();
    return causa === null ? null : CAUSAS_DA_PENDENCIA[causa];
  });
  private readonly escopo = computed(() => {
    const pessoa = this.usuario.isAuthenticated() ? (this.usuario.user()?.id ?? null) : null;
    const causa = this.causaEscolhida();
    if (pessoa === null || causa === null) return null;
    return `${pessoa}|${this.id()}|${this.produtoId()}|${causa}`;
  });
  protected readonly lista = new ListaDeInscricoesPorCursor<PendenciaDaInscricaoNoCalculoDto>({
    escopo: this.escopo,
    pedido: (pagina) => {
      const causa = this.causaEscolhida();
      if (causa === null) return undefined;
      const consulta = { processoId: this.id(), produtoId: this.produtoId(), causa };
      return pendenciasDoCalculoRequest(this.basePath, consulta, pagina);
    },
  });

  protected readonly escolha = new FormControl('', { nonNullable: true });
  protected readonly opcoes: readonly UiSelectOption[] = Object.values(
    CausaDaPendenciaDoCalculoCodigo,
  ).map((causa) => ({ value: causa, label: CAUSAS_DA_PENDENCIA[causa].nome }));
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;

  protected readonly vista = computed(() =>
    vistaDaConsulta(this.causaEscolhida(), this.lista.situacao(), this.lista.problem()),
  );
  protected readonly recusas = computed(() => recusasDaConsulta(this.lista.problem()));
  protected readonly anuncio = computed(() =>
    anuncioDaConsulta({
      causa: this.textos()?.nome ?? null,
      carregando: this.lista.carregando(),
      lido: this.lista.situacao().estado === 'lido',
      nestaPagina: this.lista.inscricoes().length,
      total: this.lista.total(),
    }),
  );
  /** Uma página seguinte sem linhas não diz que não há pendência: as anteriores tinham. */
  protected readonly ficouSemLinhas = computed(
    () => this.lista.inscricoes().length === 0 && !this.lista.naPrimeiraPagina(),
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => falhaDaConsulta(this.lista.situacao(), this.lista.problem())),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    destino: () => document.getElementById('pendencias-titulo'),
    recusada: computed(() => this.vista() !== 'lista'),
  });

  constructor() {
    effect(() => this.escolha.setValue(this.causaEscolhida() ?? '', { emitEvent: false }));
  }

  protected irParaACausa(): void {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: { causa: this.escolha.value || null },
    });
  }

  /** Um segundo acionamento antes da resposta repetiria o pedido da mesma página. */
  protected avancarPagina(): void {
    if (!this.lista.carregando()) this.lista.proximaPagina();
  }

  protected voltarPagina(): void {
    if (!this.lista.carregando()) this.lista.paginaAnterior();
  }

  protected voltarAoInicio(): void {
    this.lista.recomecar();
    document.getElementById('pendencias-titulo')?.focus();
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }
}
