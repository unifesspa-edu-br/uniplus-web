import { Directive, input } from '@angular/core';

/** Informa o motivo da indisponibilidade; não recusa o clique. */
@Directive({
  selector: 'button[uiIndisponivelPeloMotivo]',
  standalone: true,
  host: {
    '[attr.aria-disabled]': "idDoMotivo() ? 'true' : null",
    '[attr.aria-describedby]': 'idDoMotivo() || null',
  },
})
export class IndisponivelPeloMotivoDirective {
  /** `id` do texto que explica o motivo; nulo ou vazio indica disponibilidade. */
  readonly idDoMotivo = input.required<string | null>({ alias: 'uiIndisponivelPeloMotivo' });
}
