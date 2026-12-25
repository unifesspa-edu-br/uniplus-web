import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

export interface EscritoPorCopiar {
  readonly titulo: string;
  readonly linhas: readonly string[];
}

/** A lista do que a pessoa escreveu e não foi gravado. */
@Component({
  selector: 'sel-escritos-por-copiar',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p role="status">{{ escritos().length > 0 ? aviso : '' }}</p>
    @if (escritos().length > 0) {
      <section class="form-grid form-grid--1col">
        <h2>O que você fez e não foi gravado</h2>
        <p>Copie o que quiser guardar: ao sair desta tela, isto se perde.</p>
        @for (escrito of escritos(); track $index) {
          <ui-valor-em-consulta [rotulo]="escrito.titulo" [valor]="escrito.linhas" />
        }
      </section>
    }
  `,
})
export class EscritosPorCopiarComponent {
  readonly escritos = input.required<readonly EscritoPorCopiar[]>();
  protected readonly aviso = 'Parte do que você fez não foi gravada e está nesta tela para copiar.';
}
