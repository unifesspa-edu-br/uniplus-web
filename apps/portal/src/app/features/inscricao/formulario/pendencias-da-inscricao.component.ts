import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RecolhivelComponent } from '@uniplus/shared-ui/components';
import type { PendenciaDoFormulario, RecusaDoResumo } from './preenchimento-dos-formularios';

@Component({
  selector: 'ptl-pendencias-da-inscricao',
  standalone: true,
  imports: [RecolhivelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pendencias-da-inscricao.component.html',
  styleUrl: './pendencias-da-inscricao.component.css',
})
export class PendenciasDaInscricaoComponent {
  readonly motivo = input<string | null>(null);
  readonly semCurso = input(false);
  readonly pendencias = input<readonly PendenciaDoFormulario[]>([]);
  readonly irAPendencia = output<PendenciaDoFormulario>();
  readonly recusas = input<readonly RecusaDoResumo[]>([]);
  readonly comVariosFormularios = input(false);
  readonly irAoCurso = output<void>();
  readonly irARecusa = output<RecusaDoResumo>();
}
