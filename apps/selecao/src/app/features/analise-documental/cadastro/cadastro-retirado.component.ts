import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  input,
} from '@angular/core';
import { AlertComponent } from '@uniplus/shared-ui/components';

/** Por que os dados do cadastro saíram da tela. */
export interface RetiradaDoCadastro {
  readonly titulo: string;
  readonly mensagens: readonly string[];
}

/** O cadastro que já não se pode ver: fica só o motivo, que recebe o foco. */
@Component({
  selector: 'sel-cadastro-retirado',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { tabindex: '-1' },
  template: `
    <ui-alert variant="danger" [heading]="retirada().titulo">
      @for (mensagem of retirada().mensagens; track mensagem) {
        <p>{{ mensagem }}</p>
      }
    </ui-alert>
  `,
})
export class CadastroRetiradoComponent {
  readonly retirada = input.required<RetiradaDoCadastro>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => host.nativeElement.focus());
  }
}
