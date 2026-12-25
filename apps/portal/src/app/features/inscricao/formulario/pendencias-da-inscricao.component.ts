import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RecolhivelComponent } from '@uniplus/shared-ui/components';
import { focarUmaVezPorEntrega } from './focar-uma-vez-por-entrega';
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
  /** Antes de o candidato tentar enviar, o motivo só orienta: não tem a cor de erro. */
  readonly comoErro = input(false);
  readonly semCurso = input(false);
  readonly pendencias = input<readonly PendenciaDoFormulario[]>([]);
  readonly irAPendencia = output<PendenciaDoFormulario>();
  readonly recusas = input<readonly RecusaDoResumo[]>([]);
  readonly comVariosFormularios = input(false);
  readonly irAoCurso = output<void>();
  readonly irARecusa = output<RecusaDoResumo>();
  /** Uma entrega de recusas que nenhum formulário mostra: o foco vai ao resumo dela. */
  readonly entregaSemFormulario = input<unknown>(null);
  private readonly resumo = viewChild<ElementRef<HTMLElement>>('resumo');

  constructor() {
    focarUmaVezPorEntrega(
      () => (this.entregaSemFormulario() ? [this.entregaSemFormulario()] : null),
      () => this.resumo(),
    );
  }
}
