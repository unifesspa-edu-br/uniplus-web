import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'sel-motivo-da-remarcacao',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field">
      <label class="field__label is-required" [for]="id() + '-motivo'">Motivo da remarcação</label>
      <textarea
        class="input"
        [id]="id() + '-motivo'"
        [formControl]="controle()"
        maxlength="500"
        required
        [attr.aria-invalid]="erro() ? 'true' : null"
        [attr.aria-describedby]="erro() ? id() + '-motivo-erro' : null"
      ></textarea>
      @if (erro(); as mensagem) {
        <span class="field__error" [id]="id() + '-motivo-erro'">{{ mensagem }}</span>
      }
    </div>
  `,
})
export class MotivoDaRemarcacaoComponent {
  readonly id = input.required<string>();
  readonly controle = input.required<FormControl<string>>();
  readonly erro = input<string>();
}
