import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import {
  SELECAO_BASE_PATH,
  pendenciasDoCalculoRequest,
  type PendenciaDaInscricaoNoCalculoDto,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  EstadoDaLeituraComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  RecusaDoCampoComponent,
  SelectComponent,
  acompanharLeituraDaTela,
  opcoesDosCodigos,
} from '@uniplus/shared-ui/components';

import { rotaDoAcompanhamento } from '../../acompanhamento/processo/aba-do-processo';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import { CAUSAS_DA_PENDENCIA, causaDoEndereco } from '../causas-da-pendencia';
import { lerCausasDaPendencia } from '../causas-do-vocabulario';
import { acompanharTrilha, nivelDaClassificacao, nivelDoCalculo } from '../trilha-da-classificacao';
import { falhaDaConsulta, recusasDaConsulta, vistaDaLista } from '../recusa-e-falha-da-consulta';
import { anuncioDaLista } from '../anuncio-da-lista';
import { TabelaDasPendenciasComponent } from './tabela-das-pendencias.component';

const INSCRICOES = { um: 'inscrição', varios: 'inscrições' };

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
    EstadoDaLeituraComponent,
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
  private readonly vocabulario = lerCausasDaPendencia();
  protected readonly leituraDasCausas = acompanharLeituraDaTela(this.vocabulario.recurso, () =>
    document.getElementById('pendencias-causa'),
  );
  protected readonly textos = computed(() => {
    const causa = this.causaEscolhida();
    if (causa === null) return null;
    const nome = this.vocabulario.rotuloDe(causa);
    return nome === null ? null : { ...CAUSAS_DA_PENDENCIA[causa], nome };
  });
  private readonly escopo = computed(() => {
    const pessoa = idDaContaAutenticada(this.usuario);
    const causa = this.causaEscolhida();
    if (pessoa === null || causa === null) return null;
    return `${pessoa}|${this.id()}|${this.produtoId()}|${causa}`;
  });
  protected readonly lista = new ListaPorCursor<PendenciaDaInscricaoNoCalculoDto>({
    escopo: this.escopo,
    pedido: (pagina) => {
      const causa = this.causaEscolhida();
      if (causa === null) return undefined;
      const consulta = { processoId: this.id(), produtoId: this.produtoId(), causa };
      return pendenciasDoCalculoRequest(this.basePath, consulta, pagina);
    },
  });

  protected readonly escolha = new FormControl('', { nonNullable: true });
  protected readonly opcoes = computed(() =>
    opcoesDosCodigos(
      this.vocabulario.causas().filter(({ codigo }) => causaDoEndereco(codigo) !== null),
    ),
  );
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;

  private readonly estadoDaLista = computed(() =>
    this.causaEscolhida() === null
      ? 'sem-causa'
      : vistaDaLista(this.lista.situacao(), this.lista.problem()),
  );
  /** Sem o nome da causa não há lista a mostrar: quem fala é a leitura do vocabulário. */
  protected readonly vista = computed(() =>
    this.estadoDaLista() === 'lista' && this.textos() === null ? 'sem-nome' : this.estadoDaLista(),
  );
  protected readonly recusas = computed(() => recusasDaConsulta(this.lista.problem()));
  protected readonly anuncio = computed(() =>
    anuncioDaLista(this.lista, INSCRICOES, this.textos()?.nome),
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => falhaDaConsulta(this.lista.situacao(), this.lista.problem())),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    destino: () => document.getElementById('pendencias-titulo'),
    recusada: computed(() => this.estadoDaLista() !== 'lista'),
  });

  constructor() {
    acompanharTrilha(() => [
      nivelDaClassificacao(this.id()),
      nivelDoCalculo(this.id(), this.produtoId()),
      { label: 'Pendências do cálculo' },
    ]);
    effect(() => this.escolha.setValue(this.causaEscolhida() ?? '', { emitEvent: false }));
  }

  protected irParaACausa(): void {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: { causa: this.escolha.value || null },
    });
  }

  protected voltarAoInicio(): void {
    this.lista.recomecar();
    document.getElementById('pendencias-titulo')?.focus();
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }
}
