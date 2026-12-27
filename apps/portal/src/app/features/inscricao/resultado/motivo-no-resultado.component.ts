import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'ptl-motivo-no-resultado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './motivo-no-resultado.component.html',
})
export class MotivoNoResultadoComponent {
  readonly motivo = input.required<string>();
  readonly itens = input.required<readonly string[]>();
  readonly parecer = input.required<string | null>();
  readonly tituloDosItens = input.required<string>();
  readonly nomeDaLista = input<string | null>(null);
}
