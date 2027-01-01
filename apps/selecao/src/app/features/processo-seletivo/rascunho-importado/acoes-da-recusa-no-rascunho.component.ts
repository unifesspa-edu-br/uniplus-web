import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type ProblemDetails, ehPedidoNaoEnviado } from '@uniplus/shared-core/http';
import { CODIGO_ESPERA_ESGOTADA } from '@uniplus/shared-core/idempotency';
import {
  LinkDoProcessoJaCriadoComponent,
  processoJaCriado,
} from './link-do-processo-ja-criado.component';

@Component({
  selector: 'sel-acoes-da-recusa-no-rascunho',
  imports: [LinkDoProcessoJaCriadoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acoes-da-recusa-no-rascunho.component.html',
})
export class AcoesDaRecusaNoRascunhoComponent {
  readonly problema = input.required<ProblemDetails>();
  readonly indisponivel = input.required<boolean>();
  readonly descricao = input<string | null>(null);
  readonly rotuloDeRepetir = input.required<string>();
  readonly id = input<string | null>(null);
  readonly recarregar = output<void>();
  readonly repetir = output<void>();
  protected readonly codigoEspera = CODIGO_ESPERA_ESGOTADA;
  protected readonly processoJaCriado = processoJaCriado;
  protected readonly permiteRepetir = computed(
    () =>
      ehPedidoNaoEnviado(this.problema()) ||
      (this.problema().status === 503 && this.problema().code === this.codigoEspera),
  );

  protected pedirRepeticao(): void {
    if (!this.indisponivel()) this.repetir.emit();
  }
}
