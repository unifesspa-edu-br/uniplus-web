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
  output,
  untracked,
} from '@angular/core';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { ListaPorCursor, useApiResource } from '@uniplus/shared-core/http';
import {
  ConvocadosDaAvaliacaoBiopsicossocialApi,
  SELECAO_BASE_PATH,
  resumoDosConvocadosRequest,
  type ChamadaDaAvaliacaoBiopsicossocialDto,
  type ConvocadoDaAvaliacaoBiopsicossocialDto,
  type LocalDosConvocados,
  type ResumoDosConvocadosDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  FilterChipsComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { BarraDeFiltrosComponent } from '../lista-de-convocados/barra-de-filtros.component';
import {
  ListaPaginadaDeConvocadosComponent,
  PESSOAS_POR_PAGINA,
} from '../lista-de-convocados/lista-paginada-de-convocados.component';
import { pessoasEncontradas, quantasPessoas } from '../lista-de-convocados/quantas-pessoas';
import {
  FiltrosDosConvocados,
  camposDaBarra,
  deficienciasAEscolher,
  filtrosEmUsoDosConvocados,
} from './filtros-dos-convocados';
import { recusaDoAcessoNegado, type RecusaDosConvocados } from './recusa-dos-convocados.component';
import { TabelaDosConvocadosComponent } from './tabela-dos-convocados.component';

/** Os totais, os filtros e a lista dos convocados de uma chamada. */
@Component({
  selector: 'sel-convocados-da-chamada',
  standalone: true,
  imports: [
    BarraDeFiltrosComponent,
    FalhaDeLeituraComponent,
    FilterChipsComponent,
    ListaPaginadaDeConvocadosComponent,
    TabelaDosConvocadosComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './convocados-da-chamada.component.html',
  styleUrl: './convocados-da-chamada.component.css',
})
export class ConvocadosDaChamadaComponent {
  readonly processoId = input.required<string>();
  readonly chamada = input.required<ChamadaDaAvaliacaoBiopsicossocialDto>();
  /** A API recusou os totais ou a lista: quem usa tira este componente da tela. */
  readonly recusada = output<RecusaDosConvocados>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly api = inject(ConvocadosDaAvaliacaoBiopsicossocialApi);
  private readonly usuario = inject(UserContextService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  private readonly local = computed<LocalDosConvocados>(() => ({
    processoId: this.processoId(),
    chamadaId: this.chamada().id,
  }));
  private readonly conta = computed(() => idDaContaAutenticada(this.usuario));
  /** A conta e a chamada: trocar qualquer uma começa sem filtro e sem dado anterior. */
  private readonly escopo = computed(() =>
    [this.conta(), this.processoId(), this.chamada().id].join('|'),
  );
  protected readonly filtros = new FiltrosDosConvocados(this.escopo);

  private readonly resumo = useApiResource<ResumoDosConvocadosDto>(() => {
    // Outra conta não muda o endereço: é esta leitura que faz pedir de novo.
    this.conta();
    return resumoDosConvocadosRequest(this.basePath, this.local());
  });
  protected readonly lista = new ListaPorCursor<ConvocadoDaAvaliacaoBiopsicossocialDto>({
    escopo: computed(() => `${this.escopo()}|${JSON.stringify(this.filtros.consulta())}`),
    consulta: (janela) => this.api.consultar(this.local(), this.filtros.consulta(), janela),
  });

  protected readonly titulo = () => this.host.nativeElement.querySelector('h2');
  protected readonly registro = computed(() => {
    const local = this.local();
    return `${local.processoId}|${local.chamadaId}`;
  });
  protected readonly leituraDoResumo = acompanharLeituraDaTela(this.resumo, this.titulo, {
    registro: this.registro,
  });

  private readonly recusa = computed<RecusaDosConvocados | null>(() => {
    const resumo = this.leituraDoResumo.situacao();
    const lista = this.lista.situacao().estado;
    if (resumo === 'acesso-negado' || lista === 'acesso-negado') {
      return recusaDoAcessoNegado(this.resumo.problem(), this.lista.problem());
    }
    const semLista = resumo === 'nao-encontrada' || lista === 'nao-encontrado';
    return semLista ? 'nao-encontrada' : null;
  });

  protected readonly totalDePessoas = computed(() => {
    const total = this.resumo.data()?.totalDePessoas;
    if (total === undefined) {
      return this.leituraDoResumo.situacao() === 'lendo' ? 'Carregando os totais…' : '';
    }
    const convocadas = total === 1 ? 'convocada' : 'convocadas';
    return `${quantasPessoas(total)} ${convocadas} para a avaliação nesta chamada.`;
  });
  protected readonly deficiencias = computed(() =>
    deficienciasAEscolher(this.resumo.data(), this.filtros.valor('tipoDeDeficiencia')).map(
      ({ codigo, nome, quantidade }) => ({ value: codigo, label: nome, count: quantidade }),
    ),
  );
  protected readonly campos = computed(() => camposDaBarra(this.resumo.data()));
  protected readonly filtrosAplicados = computed(() =>
    filtrosEmUsoDosConvocados(this.filtros, this.resumo.data()),
  );
  /** Só o total filtrado: o da chamada inteira já está nos totais. */
  protected readonly encontradas = computed(() => {
    const total = this.lista.total();
    if (total === null || !this.filtros.emUso()) return '';
    return pessoasEncontradas(total);
  });

  constructor() {
    this.lista.limite.set(PESSOAS_POR_PAGINA);
    effect(() => {
      const recusa = this.recusa();
      if (recusa !== null) untracked(() => this.recusada.emit(recusa));
    });
  }

  protected limparFiltros(): void {
    this.filtros.limpar();
    this.focarOTitulo();
  }

  protected focarOTitulo(): void {
    afterNextRender(() => this.titulo()?.focus(), { injector: this.injector });
  }
}
