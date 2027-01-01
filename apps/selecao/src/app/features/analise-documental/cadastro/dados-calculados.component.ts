import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { DadosCalculadosDaPessoaDto } from '@uniplus/shared-data/selecao';

import { idDaPessoa } from './identificacao-do-documento';
import { ItensDeDadosDeclaradosComponent } from '../../comum-das-bancas/itens-de-dados-declarados.component';

function blocoDaPessoa({ pessoa, itens }: DadosCalculadosDaPessoaDto) {
  return {
    chave: pessoa ? idDaPessoa(pessoa) : '',
    rotulo: pessoa?.rotulo ?? 'Pessoa candidata',
    itens,
  };
}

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
        @for (calculados of comConteudo(); track calculados.chave) {
          <h3>{{ calculados.rotulo }}</h3>
          <sel-itens-de-dados-declarados [itens]="calculados.itens" />
        }
      </section>
    }
  `,
})
export class DadosCalculadosComponent {
  readonly dados = input.required<readonly DadosCalculadosDaPessoaDto[] | undefined>();
  protected readonly comConteudo = computed(() =>
    (this.dados() ?? []).filter(({ itens }) => itens.length > 0).map(blocoDaPessoa),
  );
}
