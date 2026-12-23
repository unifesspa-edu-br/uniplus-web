import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { DadosCalculadosDaPessoaDto } from '@uniplus/shared-data/selecao';

import { ItensDeDadosDeclaradosComponent } from './itens-de-dados-declarados.component';

/** O que o sistema calculou sobre cada pessoa, à parte do que a pessoa candidata declarou. */
@Component({
  selector: 'sel-dados-calculados',
  standalone: true,
  imports: [ItensDeDadosDeclaradosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (comConteudo().length > 0) {
      <section class="form-grid form-grid--1col">
        <h2>Calculados pelo sistema</h2>
        <p>O sistema calculou estes valores. A pessoa candidata não os declarou.</p>
        @for (calculados of comConteudo(); track calculados.pessoa?.ocorrenciaId) {
          <h3>{{ calculados.pessoa?.rotulo ?? 'Pessoa candidata' }}</h3>
          <sel-itens-de-dados-declarados [itens]="calculados.itens" />
        }
      </section>
    }
  `,
})
export class DadosCalculadosComponent {
  readonly dados = input.required<readonly DadosCalculadosDaPessoaDto[] | undefined>();
  protected readonly comConteudo = computed(() =>
    (this.dados() ?? []).filter((calculados) => calculados.itens.length > 0),
  );
}
