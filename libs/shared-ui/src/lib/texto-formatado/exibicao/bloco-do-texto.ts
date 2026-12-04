import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, forwardRef, input } from '@angular/core';
import { BlocoDoTexto } from '../leitura/blocos-do-texto';
import { DESTAQUES } from '../leitura/destaques';
import { IconeDoDestaqueComponent } from './icone-do-destaque';
import { rotuloDaColuna } from './rotulo-da-coluna';
import { TrechosDoTextoComponent } from './trechos-do-texto';

@Component({
  selector: 'ui-bloco-do-texto',
  standalone: true,
  imports: [
    forwardRef(() => BlocoDoTextoComponent),
    NgTemplateOutlet,
    TrechosDoTextoComponent,
    IconeDoDestaqueComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bloco-do-texto.html',
})
export class BlocoDoTextoComponent {
  readonly bloco = input.required<BlocoDoTexto>();
  readonly nivelDoPrimeiroTitulo = input(3);
  protected readonly destaques = DESTAQUES;
  protected readonly rotuloDaColuna = rotuloDaColuna;
  protected nivel(nivelDoTitulo: number): number {
    const nivel = this.nivelDoPrimeiroTitulo() + nivelDoTitulo - 1;
    if (nivel < 2) return 2;
    if (nivel > 6) return 6;
    return nivel;
  }
}
