import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  untracked,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { IndisponivelPeloMotivoDirective, levarOFocoARecusa } from '@uniplus/shared-ui/components';

const INFORME_O_NUMERO = 'Informe o número da chamada, a partir de 1.';

/** Escolhe a chamada quando o edital pede a confirmação do interesse a cada uma. */
@Component({
  selector: 'ing-seletor-da-chamada',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      id="ing-seletor-da-chamada"
      class="grid justify-items-start gap-3"
      (submit)="escolher($event)"
    >
      <label class="field" [class.is-error]="erro() !== ''">
        <span class="field__label">Número da chamada</span>
        <input
          type="number"
          class="input"
          min="1"
          step="1"
          inputmode="numeric"
          [formControl]="campo"
          [attr.aria-invalid]="erro() !== '' ? 'true' : null"
          [attr.aria-describedby]="erro() !== '' ? 'ing-numero-da-chamada-erro' : null"
        />
        @if (erro() !== '') {
          <span class="field__error" id="ing-numero-da-chamada-erro">{{ erro() }}</span>
        }
      </label>
      <div>
        <button
          type="submit"
          class="btn btn--secondary"
          [uiIndisponivelPeloMotivo]="esperaDoEnvio()"
        >
          Ver chamada
        </button>
      </div>
    </form>
  `,
})
export class SeletorDaChamadaComponent {
  readonly numero = input.required<number>();
  /** A recusa da API sobre o número, vinda do registro do prazo. */
  readonly recusa = input.required<string>();
  /** O `id` do aviso do envio não resolvido, que impede a troca de chamada. */
  readonly esperaDoEnvio = input<string | null>(null);
  readonly escolhida = output<number>();

  private readonly injector = inject(Injector);
  protected readonly campo = new FormControl<number | null>(null);
  /** A recusa da API, ou a de preenchimento; some quando a chamada muda. */
  protected readonly erro = linkedSignal({
    source: () => ({ numero: this.numero(), recusa: this.recusa() }),
    computation: ({ recusa }) => recusa,
  });

  constructor() {
    effect(() => {
      const numero = this.numero();
      untracked(() => this.campo.setValue(numero));
    });
  }

  protected escolher(evento: Event): void {
    evento.preventDefault();
    if (this.esperaDoEnvio()) return;
    const numero = this.campo.value;
    if (numero === null || !Number.isInteger(numero) || numero < 1) {
      this.erro.set(INFORME_O_NUMERO);
      levarOFocoARecusa(this.injector, 'ing-seletor-da-chamada');
      return;
    }
    this.erro.set(this.recusa());
    this.escolhida.emit(numero);
  }
}
