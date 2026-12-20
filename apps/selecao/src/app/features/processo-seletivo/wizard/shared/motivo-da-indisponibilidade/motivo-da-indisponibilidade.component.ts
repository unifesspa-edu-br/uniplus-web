import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sel-motivo-da-indisponibilidade',
  template: '<p [id]="identificador()">{{ texto() }}</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MotivoDaIndisponibilidadeComponent {
  readonly identificador = input.required<string>();
  readonly texto = input.required<string>();
}
