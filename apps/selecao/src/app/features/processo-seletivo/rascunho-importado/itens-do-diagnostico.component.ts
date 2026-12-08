import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RascunhoCriadoResponse } from '@uniplus/shared-data/selecao';
import { CausasNoDocumentoComponent } from '../recusas-do-documento/causas-no-documento.component';

@Component({
  selector: 'sel-itens-do-diagnostico',
  standalone: true,
  imports: [CausasNoDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (diagnosticos().length) {
      <p>Pendências para a publicação apontadas no momento da importação.</p>
      <sel-causas-no-documento [causas]="diagnosticos()" />
    } @else {
      <p>No momento da importação, o diagnóstico não apontou pendências.</p>
    }
  `,
})
export class ItensDoDiagnosticoComponent {
  readonly diagnosticos = input.required<RascunhoCriadoResponse['diagnosticos']>();
}
