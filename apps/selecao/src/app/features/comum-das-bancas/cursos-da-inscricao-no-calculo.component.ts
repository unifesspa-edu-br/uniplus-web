import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { formatarNumeroPtBr } from '@uniplus/shared-utils';
import type { CursoDaInscricaoNoCalculo } from './curso-da-inscricao-no-calculo';

@Component({
  selector: 'sel-cursos-da-inscricao-no-calculo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cursos-da-inscricao-no-calculo.component.html',
})
export class CursosDaInscricaoNoCalculoComponent {
  readonly cursos = input.required<readonly CursoDaInscricaoNoCalculo[]>();
  protected readonly formatarNota = (valor: number) => formatarNumeroPtBr(valor, 20);
}
