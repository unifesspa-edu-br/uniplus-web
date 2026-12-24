import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ConferenciaDoResultadoPreliminar } from '@uniplus/shared-data/selecao';

/**
 * Quantas pessoas não enviaram os documentos e quantas enviaram e esperam uma banca. A API só
 * informa depois do fim do envio, e quantidade zero não prova que todos enviaram.
 */
@Component({
  selector: 'sel-envio-dos-documentos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './envio-dos-documentos.component.html',
  styleUrl: './secao-da-conferencia.css',
})
export class EnvioDosDocumentosComponent {
  readonly conferencia = input.required<ConferenciaDoResultadoPreliminar>();

  protected readonly semEnvio = computed(() => this.conferencia().semEnvio ?? null);
  protected readonly aguardam = computed(() => this.conferencia().aguardamEncaminhamento ?? null);
  protected readonly semQuantidades = computed(
    () => this.semEnvio() === null && this.aguardam() === null,
  );
}
