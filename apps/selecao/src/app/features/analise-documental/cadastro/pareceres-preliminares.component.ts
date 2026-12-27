import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { momentoEmBelem } from './momento';

/** Os pareceres preliminares que a pessoa candidata já recebeu. */
@Component({
  selector: 'sel-pareceres-preliminares',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pareceres().length > 0) {
      <section class="form-grid form-grid--1col">
        <h2>Parecer preliminar entregue</h2>
        @for (parecer of pareceres(); track parecer.etapaNome + parecer.concluidaEm) {
          <article class="form-grid form-grid--1col">
            <h3>{{ parecer.etapaNome }}</h3>
            <ui-valor-em-consulta rotulo="Entregue em" [valor]="momento(parecer.concluidaEm)" />
            <ui-valor-em-consulta rotulo="Motivo" [valor]="parecer.motivo.descricao" />
            @if (parecer.texto; as texto) {
              <ui-valor-em-consulta rotulo="Texto" [valor]="texto" />
            }
          </article>
        }
      </section>
    }
  `,
})
export class PareceresPreliminaresComponent {
  readonly pareceres = input.required<NonNullable<CadastroAbertoDto['pareceresPreliminares']>>();
  protected readonly momento = momentoEmBelem;
}
