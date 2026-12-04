import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { lerTexto } from '../leitura/ler-texto';
import { niveisDeTitulo } from './niveis-de-titulo';
import { BlocoDoTextoComponent } from './bloco-do-texto';

@Component({
  selector: 'ui-texto-formatado',
  standalone: true,
  imports: [BlocoDoTextoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="texto-formatado">
    @for (bloco of blocos(); track $index) {
      <ui-bloco-do-texto [bloco]="bloco" [niveis]="niveis()" />
    }
  </div>`,
})
export class TextoFormatadoComponent {
  readonly texto = input.required<string>();
  readonly nivelDoPrimeiroTitulo = input(3);
  protected readonly blocos = computed(() => lerTexto(this.texto()).blocos);
  protected readonly niveis = computed(() =>
    niveisDeTitulo(this.blocos(), this.nivelDoPrimeiroTitulo()),
  );
}
