import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

/** Traz o começo do conteúdo à tela e leva o foco a ele, que precisa aceitar foco. */
export function levarAoConteudo(conteudo: HTMLElement): void {
  // Nos apps administrativos quem rola é o próprio conteúdo, que ficaria onde estava.
  conteudo.scrollTop = 0;
  conteudo.scrollIntoView();
  conteudo.focus({ preventScroll: true });
}

/**
 * Atalho para o conteúdo principal (WCAG 2.4.1). Leva a tela e o foco ao alvo sem seguir o endereço:
 * com `<base href="/">`, um `href` só com o fragmento aponta para a raiz, e segui-lo recarregaria a
 * aplicação na página inicial, com perda do que a pessoa digitou. O `href` fica para o elemento
 * continuar a ser um link.
 *
 * O alvo precisa aceitar foco (`tabindex="-1"`).
 */
@Component({
  selector: 'ui-skip-link',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'u-no-print' },
  template: `
    <a class="skip-link" [href]="'#' + targetId()" (click)="irAoAlvo($event)">{{ linkText() }}</a>
  `,
})
export class SkipLinkComponent {
  readonly targetId = input<string>('main-content');
  readonly linkText = input<string>('Ir para o conteúdo principal');
  private readonly documento = inject(DOCUMENT);

  protected irAoAlvo(evento: Event): void {
    evento.preventDefault();
    const alvo = this.documento.getElementById(this.targetId());
    if (alvo) levarAoConteudo(alvo);
  }
}
