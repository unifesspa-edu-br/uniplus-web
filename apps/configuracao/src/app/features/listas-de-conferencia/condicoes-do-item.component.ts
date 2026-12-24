import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  descreverAlternativas,
  deClausulasDoWire,
  type DadoEscolhivel,
} from '@uniplus/shared-inscricao/formulario';
import type { CondicoesDoItem } from './lista-de-conferencia-form';

/** Se o catálogo nomeia todos os dados que as condições citam. */
function nomeiaTodos(dados: ReadonlyMap<string, DadoEscolhivel>, condicoes: CondicoesDoItem) {
  return (condicoes ?? []).every((alternativa) => alternativa.every(({ dado }) => dados.has(dado)));
}

/** As alternativas pelos códigos gravados, quando não há os nomes do catálogo. */
function peloCodigo(condicoes: CondicoesDoItem): readonly string[] {
  return (condicoes ?? []).map((alternativa) =>
    alternativa
      .map(({ dado, operador, valor }) => `${dado} ${operador} ${JSON.stringify(valor)}`)
      .join(' e '),
  );
}

/** A situação do item: vale para todas as pessoas, ou só para quem satisfaz uma alternativa. */
@Component({
  selector: 'cfg-condicoes-do-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!condicoes()?.length) {
      <p class="field__hint">Vale para todas as pessoas que a banca avalia.</p>
    } @else {
      <p class="field__hint">
        Vale só para a pessoa cujos dados satisfazem ao menos uma das alternativas gravadas.
      </p>
      <ul class="u-list">
        @for (alternativa of alternativas(); track $index) {
          <li>{{ alternativa }}</li>
        }
      </ul>
    }
  `,
})
export class CondicoesDoItemComponent {
  readonly condicoes = input.required<CondicoesDoItem>();
  /** Os dados do catálogo, que nomeiam as condições; `null` enquanto ele não é lido. */
  readonly dados = input.required<ReadonlyMap<string, DadoEscolhivel> | null>();

  protected readonly alternativas = computed(() => {
    const dados = this.dados();
    const condicoes = this.condicoes();
    return dados === null || !nomeiaTodos(dados, condicoes)
      ? peloCodigo(condicoes)
      : descreverAlternativas(deClausulasDoWire(condicoes), dados);
  });
}
