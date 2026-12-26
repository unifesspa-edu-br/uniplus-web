import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { TagComponent } from '@uniplus/shared-ui/components';
import type { SituacaoDaExigencia } from './envio-de-documentos';
import type { ExigenciaPedida } from './regras-de-documentos';

/**
 * A situação do documento de cada pessoa, no cartão que junta várias: uma linha por exigência de
 * situação conhecida, com o documento e o nome dela.
 */
@Component({
  selector: 'insc-situacao-por-pessoa',
  standalone: true,
  imports: [TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    ul {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      overflow-wrap: anywhere;
    }
  `,
  template: `
    @if (linhas().length > 0) {
      <ul role="list">
        @for (linha of linhas(); track linha.chave) {
          <li>
            <span>{{ linha.texto }}</span>
            <ui-tag [variant]="linha.variante">{{ linha.rotulo }}</ui-tag>
          </li>
        }
      </ul>
    }
  `,
})
export class SituacaoPorPessoaComponent {
  readonly exigidas = input.required<readonly ExigenciaPedida[]>();
  /** A situação de cada exigência, pela chave dela; sem entrada, nada se afirma dela. */
  readonly situacoes = input.required<Readonly<Partial<Record<string, SituacaoDaExigencia>>>>();

  protected readonly linhas = computed(() =>
    this.exigidas().flatMap(({ chave, texto }) => {
      const situacao = this.situacoes()[chave];
      return situacao ? [{ chave, texto, ...situacao }] : [];
    }),
  );
}
