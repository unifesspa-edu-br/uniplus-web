import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'ui-ajuda-da-opcao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (descricao()) {
      <span class="field__hint" [id]="id()">{{ descricao() }}</span>
    }
  `,
})
export class AjudaDaOpcaoComponent {
  readonly id = input.required<string>();
  readonly descricao = input<string | null | undefined>();
}
