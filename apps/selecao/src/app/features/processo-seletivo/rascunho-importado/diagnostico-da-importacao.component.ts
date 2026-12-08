import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ItensDoDiagnosticoComponent } from './itens-do-diagnostico.component';
import { importacaoValida } from './importacao-concluida';

@Component({
  selector: 'sel-diagnostico-da-importacao',
  standalone: true,
  imports: [ItensDoDiagnosticoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (importacao(); as resultado) {
      <section aria-labelledby="diagnostico-importacao">
        <h2 id="diagnostico-importacao">Diagnóstico da importação</h2>
        <sel-itens-do-diagnostico [diagnosticos]="resultado.diagnosticos" />
      </section>
    }
  `,
})
export class DiagnosticoDaImportacaoComponent {
  readonly rascunhoId = input.required<string>();
  private readonly estado: unknown = inject(Location).getState();
  protected readonly importacao = computed(() => {
    if (typeof this.estado !== 'object' || this.estado === null) return null;
    const valor = (this.estado as Record<string, unknown>)['importacao'];
    return importacaoValida(valor) && valor.rascunhoId === this.rascunhoId() ? valor : null;
  });
}
