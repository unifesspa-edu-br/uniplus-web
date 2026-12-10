import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { CODIGO_ESPERA_ESGOTADA } from '@uniplus/shared-core/idempotency';
import {
  CODIGO_JA_PUBLICADO,
  LinkDoProcessoJaPublicadoComponent,
} from './link-do-processo-ja-publicado.component';

@Component({
  selector: 'sel-acoes-da-recusa-no-rascunho',
  imports: [LinkDoProcessoJaPublicadoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acoes-da-recusa-no-rascunho.component.html',
})
export class AcoesDaRecusaNoRascunhoComponent {
  readonly problema = input.required<ProblemDetails>();
  readonly indisponivel = input.required<boolean>();
  readonly rotuloDeRepetir = input.required<string>();
  readonly id = input<string | null>(null);
  readonly recarregar = output<void>();
  readonly repetir = output<void>();
  protected readonly codigoEspera = CODIGO_ESPERA_ESGOTADA;
  protected readonly codigoJaPublicado = CODIGO_JA_PUBLICADO;

  protected pedirRepeticao(): void {
    if (!this.indisponivel()) this.repetir.emit();
  }
}
