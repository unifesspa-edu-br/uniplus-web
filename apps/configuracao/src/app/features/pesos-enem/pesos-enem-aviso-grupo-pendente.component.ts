import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AreaPesoAreaEnemDto } from '@uniplus/shared-data/configuracao';
import type { ValoresDoGrupoDeCriacao } from './pesos-enem-form';
import { rotuloDaArea, rotuloDoGrupo } from './pesos-enem-rotulos';

/** Dados que continuam disponíveis enquanto os controles aguardam reenvio. */
@Component({
  selector: 'cfg-pesos-enem-aviso-grupo-pendente',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>
      {{ rotuloDoGrupo(grupo().grupoCurso) }}: envio sem resposta final; valores travados até o
      reenvio.
    </p>
    <ul>
      @for (area of grupo().areas; track area.codigo) {
        <li>
          {{ rotuloDaArea(areas(), area.codigo) }}: peso {{ area.peso }}, corte
          {{ area.corte ?? 'sem corte' }}.
        </li>
      }
    </ul>
    <p>Base legal: {{ grupo().baseLegal }}.</p>
  `,
})
export class PesosEnemAvisoGrupoPendenteComponent {
  readonly grupo =
    input.required<Pick<ValoresDoGrupoDeCriacao, 'grupoCurso' | 'areas' | 'baseLegal'>>();
  readonly areas = input.required<readonly AreaPesoAreaEnemDto[]>();
  protected readonly rotuloDoGrupo = rotuloDoGrupo;
  protected readonly rotuloDaArea = rotuloDaArea;
}
