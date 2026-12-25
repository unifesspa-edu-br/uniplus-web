import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** O nome da pessoa numa célula de tabela; a inscrição sem nome mostra um traço e diz por quê. */
@Component({
  selector: 'sel-nome-da-inscricao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (nome()) {
      {{ nome() }}
    } @else {
      <span aria-hidden="true">–</span><span class="sr-only">Sem nome na inscrição</span>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class NomeDaInscricaoComponent {
  readonly nome = input.required<string | null | undefined>();
}
