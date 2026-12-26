import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  devolverOFocoDoMenu,
  DrawerComponent,
  levarAoConteudo,
} from '@uniplus/shared-ui/components';
import { ItemDaNavegacao } from './navegacao-do-portal';

/**
 * A navegação do portal recolhida num menu, abaixo de 1024 px (ADR-0005 do Uni+ DS). Acima dessa
 * largura o DS esconde o botão e o shell mostra os mesmos destinos em linha.
 *
 * Os links só existem com o menu aberto, para não haver duas vezes o mesmo destino na página. A
 * gaveta fica sempre no documento, para o `aria-controls` do botão apontar para um elemento que
 * existe e para ela devolver o foco ao botão quando fecha.
 */
@Component({
  selector: 'ptl-menu-principal',
  imports: [DrawerComponent, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './menu-principal.css',
  template: `
    <button
      #botao
      type="button"
      class="topbar__menu-btn"
      aria-label="Abrir menu"
      aria-haspopup="dialog"
      [attr.aria-controls]="idDaGaveta"
      [attr.aria-expanded]="aberto()"
      (click)="abrir()"
    >
      <i class="pi pi-bars" aria-hidden="true"></i>
    </button>

    <ui-drawer
      #gaveta
      [id]="idDaGaveta"
      [(visible)]="aberto"
      heading="Menu"
      ariaLabel="Menu de navegação"
      position="left"
      (closed)="devolverOFoco()"
    >
      @if (aberto()) {
        <nav aria-label="Navegação principal">
          <ul class="uni-drawer__nav" role="list">
            @for (item of itens(); track item.label) {
              <li>
                @if (item.routerLink) {
                  <a
                    [routerLink]="item.routerLink"
                    routerLinkActive="is-active"
                    ariaCurrentWhenActive="page"
                    (click)="aberto.set(false)"
                  >
                    <i class="pi {{ item.icon }}" aria-hidden="true"></i>
                    {{ item.label }}
                  </a>
                } @else {
                  <span class="menu-principal__indisponivel" aria-disabled="true">
                    <i class="pi {{ item.icon }}" aria-hidden="true"></i>
                    {{ item.label }}
                  </span>
                }
              </li>
            }
          </ul>
        </nav>
      }
    </ui-drawer>
  `,
})
export class MenuPrincipalComponent {
  readonly itens = input.required<readonly ItemDaNavegacao[]>();

  protected readonly aberto = signal(false);
  protected readonly idDaGaveta = 'menu-principal';
  private readonly botao = viewChild.required<ElementRef<HTMLButtonElement>>('botao');
  private readonly gaveta = viewChild.required('gaveta', { read: ElementRef });
  private readonly documento = inject(DOCUMENT);

  protected abrir(): void {
    // No Safari o clique não foca o botão, e o diálogo, ao fechar, devolve o foco a quem o tinha.
    this.botao().nativeElement.focus();
    this.aberto.set(true);
  }

  protected devolverOFoco(): void {
    const conteudo = this.documento.getElementById('portal-main');
    if (!conteudo) return;
    devolverOFocoDoMenu(
      this.botao().nativeElement,
      () => levarAoConteudo(conteudo),
      this.gaveta().nativeElement,
    );
  }
}
