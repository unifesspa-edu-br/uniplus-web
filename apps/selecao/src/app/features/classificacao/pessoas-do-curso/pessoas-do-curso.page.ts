import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { ListaPorCursor, useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  detalheDoCalculoRequest,
  pessoasDoCalculoRequest,
  type DetalheDoCalculoDaClassificacao,
  type PessoaDoCalculoDto,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  acompanharLeituraDaTela,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  EstadoDaLeituraComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';

import {
  acompanharTrilha,
  lerNomeDoProcesso,
  nivelDaClassificacao,
  nivelDoCalculo,
} from '../trilha-da-classificacao';
import {
  comRecusaNaTela,
  falhaDaConsulta,
  recusasDaConsulta,
  vistaDaLista,
} from '../recusa-e-falha-da-consulta';
import { anuncioDaLista } from '../anuncio-da-lista';
import { avisosDeDadosEscondidos, cursoNoCalculo } from './curso-no-calculo';
import { filtrosDoEndereco, type FiltrosDoEndereco } from './filtros-das-pessoas';
import { FiltrosDasPessoasComponent } from './filtros-das-pessoas.component';
import { lerSituacoesNoCurso } from './situacoes-do-vocabulario';
import { linhaDaPessoa } from './linha-da-pessoa';
import { TabelaDasPessoasComponent } from './tabela-das-pessoas.component';

const PESSOAS = { um: 'pessoa', varios: 'pessoas' };

/**
 * As pessoas de um curso num cálculo da classificação: a classificação geral, a lista por
 * modalidade, a lista de espera, os eliminados e as vagas remanejadas, conforme o filtro.
 */
@Component({
  selector: 'sel-pessoas-do-curso',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    EstadoDaLeituraComponent,
    FalhaDeLeituraComponent,
    FiltrosDasPessoasComponent,
    ListFooterComponent,
    PageHeaderComponent,
    RecusaDoCampoComponent,
    RouterLink,
    TabelaDasPessoasComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pessoas-do-curso.page.html',
  styleUrl: './pessoas-do-curso.page.css',
})
export class PessoasDoCursoPage {
  readonly id = input.required<string>();
  readonly produtoId = input.required<string>();
  readonly calculoId = input.required<string>();
  readonly ofertaId = input.required<string>();
  /** Os filtros do endereço. */
  readonly situacao = input<string>();
  readonly modalidade = input<string>();
  readonly remanejadas = input<string>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly usuario = inject(UserContextService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  protected readonly vocabulario = lerSituacoesNoCurso();
  protected readonly leituraDasSituacoes = acompanharLeituraDaTela(this.vocabulario.recurso, () =>
    document.getElementById('pessoas-situacao'),
  );

  private readonly item = computed(() => ({ processoId: this.id(), produtoId: this.produtoId() }));
  protected readonly filtros = computed(() =>
    filtrosDoEndereco({
      situacao: this.situacao(),
      modalidade: this.modalidade(),
      remanejadas: this.remanejadas(),
    }),
  );

  /** Com a conta, para o que uma não vê não ficar na tela quando entra outra. */
  private readonly conta = computed(() => idDaContaAutenticada(this.usuario));
  private readonly detalhe = useApiResource<DetalheDoCalculoDaClassificacao>(() =>
    this.conta() === null
      ? undefined
      : detalheDoCalculoRequest(this.item(), this.basePath, this.calculoId()),
  );
  protected readonly leituraDoCalculo = acompanharLeituraDaTela(
    this.detalhe,
    () => document.getElementById('pessoas-titulo'),
    {
      registro: computed(() => `${this.id()}|${this.produtoId()}|${this.calculoId()}`),
    },
  );
  protected readonly curso = computed(() => {
    const resultado = this.detalhe.value();
    return resultado?.ok ? cursoNoCalculo(resultado.data, this.ofertaId()) : null;
  });

  protected readonly avisos = computed(() => {
    const curso = this.curso();
    return curso ? avisosDeDadosEscondidos(curso) : [];
  });

  private readonly escopo = computed(() => {
    const pessoa = this.conta();
    if (pessoa === null) return null;
    const lista = [this.id(), this.produtoId(), this.calculoId(), this.ofertaId()];
    return [pessoa, ...lista, JSON.stringify(this.filtros())].join('|');
  });
  protected readonly lista = new ListaPorCursor<PessoaDoCalculoDto>({
    escopo: this.escopo,
    pedido: (pagina) => {
      const curso = { calculoId: this.calculoId(), ofertaCursoOrigemId: this.ofertaId() };
      const consulta = { ...this.item(), ...curso, ...this.filtros() };
      // O 403 daqui também vem do filtro que a conta não pode usar: fica na tela, com os filtros.
      return comRecusaNaTela(pessoasDoCalculoRequest(this.basePath, consulta, pagina));
    },
  });

  protected readonly linhas = computed(() =>
    this.lista.itens().map((pessoa) => linhaDaPessoa(pessoa, this.filtros().modalidade)),
  );
  protected readonly colunas = computed(() => ({
    nome: this.curso()?.podeVerNome ?? false,
    modalidade: this.curso()?.podeVerModalidade ?? false,
    semNaEspera: this.curso()?.semNaEspera ?? 'Nenhuma',
    tituloDaEspera:
      this.filtros().modalidade === null ? 'Lista de espera' : 'Colocação nesta modalidade',
  }));
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;

  protected readonly vista = computed(() =>
    vistaDaLista(this.lista.situacao(), this.lista.problem()),
  );
  protected readonly recusas = computed(() => recusasDaConsulta(this.lista.problem()));
  protected readonly anuncio = computed(() => anuncioDaLista(this.lista, PESSOAS));
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => falhaDaConsulta(this.lista.situacao(), this.lista.problem())),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    registro: computed(
      () => `${this.id()}|${this.produtoId()}|${this.calculoId()}|${this.ofertaId()}`,
    ),
    destino: () => document.getElementById('pessoas-titulo'),
    recusada: computed(() => this.vista() !== 'lista'),
  });

  constructor() {
    acompanharTrilha(lerNomeDoProcesso(this.id), () => [
      nivelDaClassificacao(this.id()),
      nivelDoCalculo(this.id(), this.produtoId()),
      { label: 'Pessoas do curso' },
    ]);
  }

  protected filtrar(queryParams: FiltrosDoEndereco): void {
    void this.router.navigate([], { relativeTo: this.rota, queryParams });
  }

  protected voltarAoInicio(): void {
    this.lista.recomecar();
    document.getElementById('pessoas-titulo')?.focus();
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }
}
