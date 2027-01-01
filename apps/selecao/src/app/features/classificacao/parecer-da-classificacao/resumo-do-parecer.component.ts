import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import {
  acompanharLeitura,
  AlertComponent,
  DadoDirective,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListaDeDadosComponent,
  SelectComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { SituacaoDaClassificacaoDoItemCodigo } from '@uniplus/shared-data/selecao';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { EstadoDoParecerDaClassificacao } from './estado-do-parecer-da-classificacao';
import { TEXTO_DO_CALCULO_INTERROMPIDO_POR_EMPATE } from './textos-da-classificacao';

/** O resultado avaliado: o cálculo, por que não aceita parecer e quantos pareceres há. */
@Component({
  selector: 'sel-resumo-do-parecer',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DadoDirective,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListaDeDadosComponent,
    SelectComponent,
    SpinnerComponent,
    DateBrPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumo-do-parecer.component.html',
})
export class ResumoDoParecerComponent {
  readonly idDoImpedimento = input.required<string>();
  protected readonly estado = inject(EstadoDoParecerDaClassificacao);
  private readonly problemas = inject(ProblemI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly produto = new FormControl('', { nonNullable: true });
  protected readonly opcoesDeResultado = computed(() =>
    this.estado.resultados().map((item) => ({ value: item.produtoId, label: item.nome })),
  );
  protected readonly semResultado = computed(
    () => this.estado.situacao.data()?.length === 0 && !this.estado.situacao.isLoading(),
  );
  protected readonly textoDoEmpate = TEXTO_DO_CALCULO_INTERROMPIDO_POR_EMPATE;
  protected readonly calculoParadoNoEmpate = computed(
    () =>
      this.estado.resultado()?.situacao.codigo ===
      SituacaoDaClassificacaoDoItemCodigo.INTERROMPIDA_POR_EMPATE,
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => this.mensagemDaFalha()),
    pendente: computed(() => this.estado.situacao.isLoading()),
    recarregar: () => this.estado.situacao.reler(),
    destino: () => this.host.nativeElement.querySelector('h2'),
  });

  constructor() {
    effect(() => this.produto.setValue(this.estado.resultado()?.produtoId ?? ''));
  }

  private mensagemDaFalha(): string | null {
    const problema = this.estado.situacao.problem();
    if (problema) return this.problemas.resolve(problema).title;
    return this.estado.situacao.error() ? this.problemas.semResposta().title : null;
  }
}
