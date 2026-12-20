import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sel-motivo-do-botao',
  template: '<p [id]="identificador()">{{ texto() }}</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MotivoDoBotaoComponent {
  readonly identificador = input.required<string>();
  readonly texto = input.required<string>();
}
