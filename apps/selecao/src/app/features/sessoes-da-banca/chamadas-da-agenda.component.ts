import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ChamadaDaAgendaDto } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

const SEM_FORMA =
  'A forma da sessão não está declarada nesta chamada, e por isso nela não se agendam sessões.';

function textoDaChamada(chamada: ChamadaDaAgendaDto, podeAgendar: boolean): string {
  const { numero, formaDaSessao, primeiroDiaPermitido } = chamada;
  if (!formaDaSessao) return `Chamada ${numero}. ${SEM_FORMA}`;
  const forma = `Chamada ${numero}. Forma da sessão: ${formaDaSessao.rotulo}.`;
  if (!podeAgendar || !primeiroDiaPermitido) return forma;
  return `${forma} Primeiro dia em que se pode agendar: ${formatarDataBr(primeiroDiaPermitido)}.`;
}

/** A forma da sessão de cada chamada e, para quem agenda, o primeiro dia permitido. */
@Component({
  selector: 'sel-chamadas-da-agenda',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (textos().length > 0) {
      <ul>
        @for (texto of textos(); track texto) {
          <li>{{ texto }}</li>
        }
      </ul>
    }
  `,
})
export class ChamadasDaAgendaComponent {
  readonly chamadas = input.required<readonly ChamadaDaAgendaDto[]>();
  readonly podeAgendar = input.required<boolean>();
  protected readonly textos = computed(() =>
    this.chamadas().map((chamada) => textoDaChamada(chamada, this.podeAgendar())),
  );
}
