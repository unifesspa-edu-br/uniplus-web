import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { ParecerNaTela } from './parecer-preliminar';
import type { PrazoParaCorrigir } from './prazos-para-corrigir';

/** A opinião de quem fez a pré-análise e até quando a pessoa pode corrigir o que enviou. */
@Component({
  selector: 'ptl-parecer-preliminar',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="parecer__titulo">Parecer preliminar</h2>
    <p class="parecer__alcance">
      O parecer preliminar não é uma decisão. A análise dos documentos ainda será feita e pode
      concluir de outra forma.
    </p>
    @for (parecer of pareceres(); track parecer.chave) {
      <div class="parecer__item">
        <h3 class="parecer__etapa">{{ parecer.etapa }}</h3>
        <p>Concluído em {{ parecer.concluidoEm }}.</p>
        <p>Motivo: {{ parecer.motivo }}</p>
        @if (parecer.texto; as texto) {
          <p class="parecer__texto">{{ texto }}</p>
        }
      </div>
    }
    @for (prazo of prazos(); track prazo.codigo) {
      <p class="parecer__prazo">{{ prazo.frase }}</p>
      @if (prazo.link; as link) {
        <a class="btn btn--secondary btn--sm btn--quebrar-linha" [routerLink]="link.rota">{{
          link.nome
        }}</a>
      }
    }
  `,
  styles: `
    :host,
    .parecer__item {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      justify-items: start;
      gap: var(--space-2);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }

    h2,
    h3,
    p {
      margin: 0;
    }

    .parecer__titulo {
      font-size: var(--text-lg);
    }

    .parecer__etapa {
      font-size: var(--text-md);
    }

    .parecer__item {
      justify-self: stretch;
      padding-block-start: var(--space-4);
      border-block-start: 1px solid var(--border-subtle);
    }

    .parecer__texto {
      white-space: pre-line;
    }

    .parecer__prazo {
      font-weight: var(--weight-semibold);
    }
  `,
})
export class ParecerPreliminarComponent {
  readonly pareceres = input.required<readonly ParecerNaTela[]>();
  readonly prazos = input.required<readonly PrazoParaCorrigir[]>();
}
