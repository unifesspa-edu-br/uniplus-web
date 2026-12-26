import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ParecerAberto } from './parecer-aberto';

/** O que o cálculo diz das inscrições escolhidas. O sentido é só mostrado, nunca escolhido. */
@Component({
  selector: 'sel-contexto-do-parecer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>
      Parecer pelo cálculo:
      <strong>{{ aberto.sentido() === 'FAVORAVEL' ? 'Favorável' : 'Desfavorável' }}</strong>
    </p>
    @if (aberto.causas().length > 0) {
      <p>Causas da eliminação:</p>
      <ul>
        @for (causa of aberto.causas(); track $index) {
          <li>{{ causa }}</li>
        }
      </ul>
    }
  `,
})
export class ContextoDoParecerComponent {
  protected readonly aberto = inject(ParecerAberto);
}
