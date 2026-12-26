import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';

function situacaoDoLink(nome: string, informado: boolean | undefined): string | null {
  if (informado === undefined) return null;
  return `${nome}: ${informado ? 'informado' : 'não informado'}`;
}

/**
 * Onde a sessão acontece: o local, na presencial, ou se os links foram informados, na
 * videoconferência. A API diz qual dos dois vem; o endereço dos links não chega à agenda.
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
      <span>Não informado</span>
    }
  `,
})
export class LocalDaSessaoComponent {
  readonly sessao = input.required<SessaoAgendadaDto>();
  protected readonly links = computed(() =>
    [
      situacaoDoLink('Link da entrevista', this.sessao().linkDaEntrevistaInformado),
      situacaoDoLink('Link da discussão', this.sessao().linkDaDiscussaoInformado),
    ].filter((situacao) => situacao !== null),
  );
}
