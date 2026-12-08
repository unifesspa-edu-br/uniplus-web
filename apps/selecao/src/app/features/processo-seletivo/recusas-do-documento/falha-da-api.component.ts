import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { paginaDoProblema, type ProblemDetails } from '@uniplus/shared-core/http';
import { CausasNoDocumentoComponent } from './causas-no-documento.component';

@Component({
  selector: 'sel-falha-da-api',
  standalone: true,
  imports: [CausasNoDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>{{ problema().title }}</p>
    @if (problema().detail; as detalhe) {
      <p>{{ detalhe }}</p>
    }
    <p>Código: {{ problema().code }}</p>
    @if (paginaDoProblema(problema()); as pagina) {
      <a [href]="pagina" target="_blank" rel="noopener noreferrer"
        >Detalhes do erro<span class="sr-only">, abre em nova aba</span></a
      >
    }
    <sel-causas-no-documento
      [causas]="problema().errors ?? []"
      [problema]="problema()"
      [nomeDoCampo]="nomeDoCampo()"
    />
    <ng-content />
  `,
})
export class FalhaDaApiComponent {
  readonly problema = input.required<ProblemDetails>();
  readonly nomeDoCampo = input<(campo: string) => string | null | undefined>(() => null);
  protected readonly paginaDoProblema = paginaDoProblema;
}
