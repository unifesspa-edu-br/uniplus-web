import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

export interface EscritoPorCopiar {
  readonly titulo: string;
  readonly linhas: readonly string[];
}

const NAO_GRAVADO = {
  titulo: 'O que você fez e não foi gravado',
  aviso: 'Parte do que você fez não foi gravada e está nesta tela para copiar.',
};
const SEM_AFIRMAR = {
  titulo: 'O que você preencheu',
  aviso: 'O que você preencheu está nesta tela para copiar.',
};

/** A lista do que a pessoa escreveu e a tela já não tem onde enviar. */
@Component({
  selector: 'sel-escritos-por-copiar',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p role="status">{{ escritos().length > 0 ? textos().aviso : '' }}</p>
    @if (escritos().length > 0) {
      <section class="form-grid form-grid--1col">
        <h2>{{ textos().titulo }}</h2>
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
  /** Um envio pode ter sido gravado sem a tela saber. */
  readonly semDesfecho = input(false);
  protected readonly textos = computed(() => (this.semDesfecho() ? SEM_AFIRMAR : NAO_GRAVADO));
}
