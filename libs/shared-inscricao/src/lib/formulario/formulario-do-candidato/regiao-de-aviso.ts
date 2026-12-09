import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';

import type { AvisoAoLeitorDeTela } from './aviso-ao-leitor-de-tela';

/**
 * Região viva do leitor de tela. Cada ocorrência vira um parágrafo novo, criado já com o texto e
 * acrescentado de uma vez: o leitor só fala o que é acrescentado, e um parágrafo vazio seguido do texto
 * seria lido em dois momentos.
 */
@Component({
  selector: 'insc-regiao-de-aviso',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sr-only',
    'aria-live': 'polite',
    'aria-atomic': 'false',
    'aria-relevant': 'additions',
  },
  template: '',
})
export class RegiaoDeAvisoComponent {
  readonly aviso = input.required<AvisoAoLeitorDeTela>();
  private readonly regiao = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    effect(() => {
      const { texto } = this.aviso();
      untracked(() => this.escrever(texto));
    });
  }

  private escrever(texto: string): void {
    if (texto === '') {
      if (this.regiao.firstChild) this.regiao.replaceChildren();
      return;
    }
    const paragrafo = this.regiao.ownerDocument.createElement('p');
    paragrafo.textContent = texto;
    this.regiao.replaceChildren(paragrafo);
  }
}
