import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';

/**
 * Onde a sessão acontece: o local, na presencial, ou a forma, na videoconferência, com os links já
 * informados. O endereço deles não chega à agenda.
 */
@Component({
  selector: 'sel-local-da-sessao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sessao().local; as local) {
      <span>{{ local }}</span>
    } @else if (links().length > 0) {
      <ul class="table-responsive__pilha m-0 list-none p-0">
        @for (link of links(); track link) {
          <li>{{ link }}</li>
        }
      </ul>
    } @else {
      <span>{{ sessao().forma.rotulo }}</span>
    }
  `,
})
export class LocalDaSessaoComponent {
  readonly sessao = input.required<SessaoAgendadaDto>();
  protected readonly links = computed(() =>
    [
      this.sessao().linkDaEntrevistaInformado ? 'Link da entrevista: informado' : null,
      this.sessao().linkDaDiscussaoInformado ? 'Link da discussão: informado' : null,
    ].filter((informado) => informado !== null),
  );
}
