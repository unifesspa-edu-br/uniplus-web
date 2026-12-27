import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { leituraDoConteudo } from './leitura-do-conteudo';

type Resultado = NonNullable<ReturnType<typeof leituraDoConteudo>['resultadoContestado']>;

@Component({
  selector: 'sel-cursos-do-resultado-contestado',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cursos-do-resultado-contestado.component.html',
})
export class CursosDoResultadoContestadoComponent {
  readonly cursos = input.required<NonNullable<Resultado['cursos']>>();
}
