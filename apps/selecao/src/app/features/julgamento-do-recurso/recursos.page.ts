import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  julgamentosDeRecursoRequest,
  type JulgamentoDeRecursoDaBancaDto,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  SelectComponent,
} from '@uniplus/shared-ui/components';
import { anuncioDaLista } from '../classificacao/anuncio-da-lista';
import {
  comRecusaNaTela,
  falhaDaConsulta,
  vistaDaLista,
} from '../classificacao/recusa-e-falha-da-consulta';
import { SITUACOES_DOS_RECURSOS } from './estado-dos-recursos';
import { linhaDoRecurso } from './linha-do-recurso';

@Component({
  selector: 'sel-recursos',
  standalone: true,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    PageHeaderComponent,
    SelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recursos.page.html',
})
export class RecursosPage {
  readonly id = input.required<string>();
  readonly faseId = input.required<string>();
  readonly bancaId = input.required<string>();
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly usuario = inject(UserContextService);
  private readonly situacao = signal<string | null>(null);
  protected readonly escolha = new FormControl('', { nonNullable: true });
  protected readonly opcoes = SITUACOES_DOS_RECURSOS;
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  private readonly escopo = computed(() => {
    const conta = idDaContaAutenticada(this.usuario);
    return conta === null
      ? null
      : [conta, this.id(), this.faseId(), this.bancaId(), this.situacao()].join('|');
  });
  protected readonly lista = new ListaPorCursor<JulgamentoDeRecursoDaBancaDto>({
    escopo: this.escopo,
    pedido: (pagina) =>
      comRecusaNaTela(
        julgamentosDeRecursoRequest(
          this.basePath,
          { processoId: this.id(), faseId: this.faseId(), bancaId: this.bancaId() },
          this.situacao(),
          pagina,
        ),
      ),
  });
  protected readonly linhas = computed(() => this.lista.itens().map(linhaDoRecurso));
  protected readonly mostraAtribuicao = computed(() =>
    this.linhas().some((linha) => linha.decididoPorUmaPessoa),
  );
  protected readonly vista = computed(() =>
    vistaDaLista(this.lista.situacao(), this.lista.problem()),
  );
  protected readonly anuncio = computed(() =>
    anuncioDaLista(this.lista, { um: 'recurso', varios: 'recursos' }),
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => falhaDaConsulta(this.lista.situacao(), this.lista.problem())),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    registro: computed(() => `${this.id()}|${this.faseId()}|${this.bancaId()}`),
    destino: () => document.getElementById('recursos-titulo'),
    recusada: computed(() => this.vista() !== 'lista'),
  });

  protected filtrar(): void {
    this.situacao.set(this.escolha.value || null);
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }

  protected voltarAoInicio(): void {
    this.lista.recomecar();
    document.getElementById('recursos-titulo')?.focus();
  }
}
