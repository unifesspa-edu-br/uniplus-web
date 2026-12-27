import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { desfechoDe } from '../recursos/carga-do-recurso';
import { lerNaPagina } from '../recursos/leitura-da-pagina';
import { prazoNaLista } from '../recursos/prazo-na-lista';
import { fimDoPrazoPorExtenso } from '../recursos/prazo-do-recurso';
import { instanteEmBelem } from '../instante-em-belem';
import { HabilitacaoNoResultadoComponent } from './habilitacao-no-resultado.component';
import { MotivoNoResultadoComponent } from './motivo-no-resultado.component';

@Component({
  selector: 'ptl-resultado-da-inscricao',
  imports: [
    RouterLink,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    SpinnerComponent,
    HabilitacaoNoResultadoComponent,
    MotivoNoResultadoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-da-inscricao.component.html',
  host: { tabindex: '-1' },
})
export class ResultadoDaInscricaoComponent {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly processoId = input.required<string>();
  readonly nomeDoProcesso = input.required<string>();
  protected readonly data = instanteEmBelem;
  protected readonly fimDoPrazo = fimDoPrazoPorExtenso;

  protected readonly resultados = lerNaPagina({
    parametros: () => this.processoId(),
    ler: (id) => this.api.listarResultados(id).pipe(map(desfechoDe)),
    destino: () => this.host.nativeElement,
  });
  protected readonly recursos = lerNaPagina({
    parametros: () => this.processoId(),
    ler: (id) => this.api.listar(id).pipe(map(desfechoDe)),
    destino: () => this.host.nativeElement,
  });
  protected readonly prazos = computed(
    () => this.recursos.dado()?.map((recurso) => prazoNaLista(this.processoId(), recurso)) ?? [],
  );
  protected readonly prazosSemResultado = computed(() =>
    this.prazos().filter(
      (prazo) =>
        !this.resultados.dado()?.some((r) => r.prazoDeRecurso?.prazoDeRecursoId === prazo.id),
    ),
  );
}
