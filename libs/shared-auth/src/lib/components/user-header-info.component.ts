import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { createDisclosureController } from '@uniplus/shared-core/dom';
import {
  AuthService,
  PerfisDeAcessoService,
  PROVEDOR_DE_LOGIN,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { UserProfileDialogComponent } from './user-profile-dialog.component';

/**
 * Bloco de identificação do usuário para uso em headers.
 * Autenticado: nome social (ou civil), username, perfis de acesso concedidos e
 * menu de conta. Sem sessão ativa: botão "Entrar" (ou "Entrar com gov.br", quando o app provê
 * `PROVEDOR_DE_LOGIN`) que inicia o login OIDC — seguro
 * para uso em layouts que misturam rotas públicas e autenticadas.
 */
@Component({
  selector: 'auth-user-header-info',
  standalone: true,
  imports: [UserProfileDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (userContext.user(); as profile) {
      <div class="menu-wrapper ui-user-menu">
        <button
          #trigger
          type="button"
          class="user-chip"
          [id]="buttonId"
          aria-haspopup="menu"
          [attr.aria-expanded]="menuOpen() ? 'true' : 'false'"
          [attr.aria-controls]="menuId"
          [attr.aria-label]="'Abrir menu da conta de ' + userContext.displayName()"
          (click)="toggleMenu()"
          (keydown)="onTriggerKeydown($event)"
        >
          <!-- Inicial pintada em ::before (ver shared-ui/styles/components.css) — SC 2.5.3. -->
          <span
            class="user-chip__avatar"
            aria-hidden="true"
            [attr.data-initials]="initials(userContext.firstDisplayName())"
          ></span>
          <span class="ui-user-header__text">
            <strong data-testid="auth-user-display-name">{{
              userContext.firstDisplayName()
            }}</strong>
          </span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        <ul #menu class="menu" role="menu" [id]="menuId" aria-label="Conta" [hidden]="!menuOpen()">
          <li class="menu__account" role="presentation">
            <span class="menu__account-info">
              <strong class="menu__account-name" data-testid="auth-user-full-name">{{
                userContext.displayName()
              }}</strong>
              <span class="menu__account-meta" data-testid="auth-user-username">
                &#64;{{ profile.username }}
              </span>
            </span>
          </li>
          @if (perfis.estado() !== 'carregada') {
            <li class="menu__account menu__perfis" role="presentation">
              <span class="menu__account-meta" data-testid="auth-user-perfis-indisponiveis">
                Perfis indisponíveis
              </span>
            </li>
          } @else if (perfis.rotulos().length) {
            <li class="menu__account menu__perfis" role="presentation">
              <div role="group" aria-label="Perfis de acesso" data-testid="auth-user-perfis">
                @for (rotulo of perfis.rotulos(); track $index) {
                  <span class="menu__account-meta menu__perfil">{{ rotulo }}</span>
                }
              </div>
            </li>
          }
          <li class="menu__divider" role="separator"></li>
          <li role="none">
            <button
              type="button"
              class="menu__item"
              role="menuitem"
              data-testid="auth-user-profile-item"
              (keydown)="onMenuKeydown($event)"
              (click)="openProfile()"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              Meu perfil
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              class="menu__item menu__item--danger"
              role="menuitem"
              (keydown)="onMenuKeydown($event)"
              (click)="logout()"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
              Sair
            </button>
          </li>
        </ul>
      </div>
      @if (profileOpen()) {
        <auth-user-profile-dialog (closed)="onProfileClosed()" />
      }
    } @else {
      <button type="button" class="btn btn--sm" (click)="login()">
        <span class="entrar"
          >Entrar
          @if (loginPeloGovbr) {
            <span class="entrar__provedor"> com gov.br</span>
          }
        </span>
      </button>
    }
  `,
  styles: `
    .entrar,
    .entrar__provedor {
      line-height: 1.25;
    }
    /* No celular o botão mostra só "Entrar"; o logotipo do gov.br ao lado já diz o provedor. */
    @media (max-width: 479px) {
      .entrar__provedor {
        display: none;
      }
    }
    /* Continua o bloco da conta: sem o respiro duplo entre a linha do @usuário e os perfis. */
    .menu__perfis {
      padding-top: 0;
    }
    .menu__perfil {
      display: block;
      white-space: normal;
      overflow-wrap: anywhere;
    }
  `,
})
export class UserHeaderInfoComponent {
  private static idSeed = 0;

  protected readonly userContext = inject(UserContextService);
  protected readonly perfis = inject(PerfisDeAcessoService);
  protected readonly loginPeloGovbr = inject(PROVEDOR_DE_LOGIN, { optional: true })?.id === 'govbr';
  private readonly authService = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly triggerRef = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly menuRef = viewChild<ElementRef<HTMLElement>>('menu');
  private readonly disclosure = createDisclosureController({
    document: this.document,
    host: this.host,
    panel: this.menuRef,
    trigger: this.triggerRef,
    initialFocusSelector: '[role="menuitem"]',
  });

  protected readonly menuOpen = this.disclosure.open;
  protected readonly profileOpen = signal(false);
  protected readonly buttonId = `auth-user-menu-button-${++UserHeaderInfoComponent.idSeed}`;
  protected readonly menuId = `auth-user-menu-${UserHeaderInfoComponent.idSeed}`;

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  protected toggleMenu(): void {
    this.disclosure.toggle();
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    this.disclosure.openPanel();
  }

  protected onMenuKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.disclosure.close(true);
    } else if (TECLAS_DE_NAVEGACAO_DO_MENU.includes(event.key)) {
      event.preventDefault();
      this.moverFocoDoMenu(event.key);
    }
  }

  private moverFocoDoMenu(tecla: string): void {
    const items = this.menuItems();
    if (!items.length) return;
    const currentIndex = items.indexOf(this.document.activeElement as HTMLElement);
    items[proximoItemDoMenu(tecla, currentIndex, items.length - 1)]?.focus();
  }

  protected openProfile(): void {
    // O foco volta ao chip (não ao item, que some com o menu) quando o modal fecha.
    this.disclosure.close(false);
    this.profileOpen.set(true);
  }

  protected onProfileClosed(): void {
    this.profileOpen.set(false);
    this.triggerRef()?.nativeElement.focus();
  }

  protected logout(): void {
    this.disclosure.close(false);
    void this.authService.logout();
  }

  protected login(): void {
    void this.authService.login();
  }

  private menuItems(): HTMLElement[] {
    return Array.from(
      this.menuRef()?.nativeElement.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    this.disclosure.closeOnDocumentClick(event);
  }

  @HostListener('document:keydown.escape')
  protected onDocumentEscape(): void {
    this.disclosure.closeOnEscape();
  }
}

/** O item que a tecla de navegação alcança; as setas dão a volta nas pontas. */
const TECLAS_DE_NAVEGACAO_DO_MENU = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

function proximoItemDoMenu(tecla: string, atual: number, ultimo: number): number {
  switch (tecla) {
    case 'Home':
      return 0;
    case 'End':
      return ultimo;
    case 'ArrowUp':
      return atual <= 0 ? ultimo : atual - 1;
    default:
      return atual >= ultimo ? 0 : atual + 1;
  }
}
