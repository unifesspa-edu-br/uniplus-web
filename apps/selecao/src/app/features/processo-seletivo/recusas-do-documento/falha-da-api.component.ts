import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { paginaDoProblema, type ProblemDetails } from '@uniplus/shared-core/http';
import { LinkDetalhesDoErroComponent } from '@uniplus/shared-ui/components';
import { CausasNoDocumentoComponent } from './causas-no-documento.component';

@Component({
  selector: 'sel-falha-da-api',
  standalone: true,
  imports: [CausasNoDocumentoComponent, LinkDetalhesDoErroComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="quebra-palavra-longa">{{ problema().title }}</p>
    @if (problema().detail; as detalhe) {
      <p class="quebra-palavra-longa">{{ detalhe }}</p>
    }
    @if (problema().code) {
      <p class="quebra-palavra-longa">Código: {{ problema().code }}</p>
    }
    @if (paginaDoProblema(problema()); as pagina) {
      <ui-link-detalhes-do-erro [pagina]="pagina" />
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
