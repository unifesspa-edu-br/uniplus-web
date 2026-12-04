import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'ui-anterior-e-seguinte',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './anterior-e-seguinte.component.html',
})
export class AnteriorESeguinteComponent {
  readonly anterior = input<string | null>(null);
  readonly seguinte = input<string | null>(null);
  readonly rotuloDaNavegacao = input.required<string>();
  readonly anteriorAcionado = output<void>();
  readonly seguinteAcionado = output<void>();
}
