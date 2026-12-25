import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { BancaDaAnalise } from './analise-das-bancas';

/** O local, o horário e a situação de uma banca, com o que quem cuida dela pode mudar. */
@Component({
  selector: 'sel-dados-da-banca',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl>
      <dt>Local</dt>
      <dd>{{ banca().local }}</dd>
      <dt>Horário de trabalho</dt>
      @for (horario of banca().horarios; track $index) {
        <dd>{{ horario }}</dd>
      } @empty {
        <dd>Não informado</dd>
      }
      <dt>Situação</dt>
      <dd>{{ banca().situacao }}</dd>
    </dl>
    @if (permiteMudar() && !banca().encerrada) {
      <div class="dados__acoes">
        <button type="button" class="btn btn--secondary" (click)="alterar.emit()">
          Alterar dados<span class="sr-only"> da banca {{ banca().identificacao.nome }}</span>
        </button>
        <button type="button" class="btn btn--secondary" (click)="encerrar.emit()">
          Encerrar banca<span class="sr-only"> {{ banca().identificacao.nome }}</span>
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .dados__acoes {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class DadosDaBancaComponent {
  readonly banca = input.required<BancaDaAnalise>();
  readonly permiteMudar = input.required<boolean>();
  readonly alterar = output<void>();
  readonly encerrar = output<void>();
}
