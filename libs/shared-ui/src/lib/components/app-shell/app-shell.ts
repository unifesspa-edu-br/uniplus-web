import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { A11yMenuComponent } from '../a11y-menu/a11y-menu';
import { BackToTopComponent } from '../back-to-top/back-to-top';
import { devolverOFocoDoMenu } from '../drawer/devolver-o-foco-do-menu';
import { DrawerComponent } from '../drawer/drawer';
import { InstitutionalBarComponent } from '../institutional-bar/institutional-bar';
import { MarcaInstitucionalComponent } from '../marca-institucional/marca-institucional';
import { levarAoConteudo, SkipLinkComponent } from '../skip-link/skip-link';
import { VlibrasLoaderComponent } from '../vlibras-loader/vlibras-loader';

export interface UiShellNavItem {
  label: string;
  icon?: string;
  routerLink?: string | readonly unknown[];
  exact?: boolean;
  disabled?: boolean;
  /** Pendências da tela do item; o número aparece ao lado do nome quando maior que zero. */
  pendencias?: number;
}

export interface UiShellNavGroup {
  label: string;
  items: readonly UiShellNavItem[];
}

export interface UiShellBreadcrumbItem {
  label: string;
  routerLink?: string | readonly unknown[];
  /** Os filtros com que o nível foi deixado, para a volta por ele os conservar. */
  queryParams?: Readonly<Record<string, string>>;
}

let shellIdSeed = 0;

@Component({
  selector: 'ui-app-shell',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    A11yMenuComponent,
    BackToTopComponent,
    DrawerComponent,
    InstitutionalBarComponent,
    MarcaInstitucionalComponent,
    SkipLinkComponent,
    VlibrasLoaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ui-app-shell">
      <ui-skip-link [targetId]="mainId" />
      <ui-institutional-bar>
        <ui-a11y-menu />
        <ng-content select="[uiShellActions]" />
      </ui-institutional-bar>

      <div
        class="admin-shell"
        [attr.data-sidebar-desktop]="sidebarDesktopOpen() ? 'open' : 'closed'"
      >
        <aside class="sidebar u-no-print" [id]="sidebarId" aria-label="Painel administrativo">
          <div class="sidebar__brand">
            <ui-marca-institucional class="sidebar__marca" [rotulada]="false" fundo="escuro" />
            <div class="sidebar__brand-copy">
              <div class="sidebar__brand-title">{{ appName() }}</div>
              @if (subtitle()) {
                <div class="sidebar__brand-sub">{{ subtitle() }}</div>
              }
            </div>
          </div>
          <nav aria-label="Navegação principal">
            @for (group of navGroups(); track group.label) {
              <div class="sidebar__label">{{ group.label }}</div>
              @for (item of group.items; track item.label) {
                @if (item.routerLink && !item.disabled) {
                  <a
                    [routerLink]="item.routerLink"
                    routerLinkActive="is-active"
                    [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                    ariaCurrentWhenActive="page"
                  >
                    @if (item.icon) {
                      <i [class]="'pi ' + item.icon" aria-hidden="true"></i>
                    }
                    <span>{{ item.label }}</span>
                    <ng-container
                      [ngTemplateOutlet]="totalDePendencias"
                      [ngTemplateOutletContext]="{ $implicit: item.pendencias }"
                    />
                  </a>
                } @else {
                  <span class="sidebar__link is-disabled" aria-disabled="true">
                    <i [class]="'pi ' + (item.icon ?? 'pi-circle')" aria-hidden="true"></i>
                    <span>{{ item.label }}</span>
                  </span>
                }
              }
            }
          </nav>
          <footer class="sidebar__bottom">
            @if (footerLabel()) {
              <span class="ui-app-shell__footer-label">{{ footerLabel() }}</span>
            }
            @if (!mobileMenuOpen()) {
              <ng-container [ngTemplateOutlet]="usuario" />
            }
          </footer>
        </aside>

        <div class="admin-main">
          <header class="admin-topbar u-no-print" role="banner">
            <button
              #botaoDoMenu
              type="button"
              class="sidebar-toggle sidebar-toggle--compacto"
              [attr.aria-label]="mobileMenuOpen() ? 'Fechar menu' : 'Abrir menu'"
              [attr.aria-controls]="mobileDrawerId"
              [attr.aria-expanded]="mobileMenuOpen() ? 'true' : 'false'"
              (click)="toggleMobileMenu()"
            >
              <i class="pi pi-bars" aria-hidden="true"></i>
            </button>

            <button
              type="button"
              class="sidebar-toggle sidebar-toggle--amplo"
              [attr.aria-label]="
                sidebarDesktopOpen() ? 'Recolher menu lateral' : 'Expandir menu lateral'
              "
              [attr.aria-expanded]="sidebarDesktopOpen() ? 'true' : 'false'"
              (click)="toggleDesktopSidebar()"
            >
              <i class="pi pi-bars" aria-hidden="true"></i>
            </button>

            <nav class="breadcrumb" aria-label="Breadcrumb">
              <ol class="breadcrumb__list">
                @for (item of breadcrumb(); track $index; let last = $last) {
                  <li class="breadcrumb__item">
                    @if (item.routerLink && !last) {
                      <a
                        class="breadcrumb__link"
                        [routerLink]="item.routerLink"
                        [queryParams]="item.queryParams"
                      >
                        {{ item.label }}
                      </a>
                    } @else {
                      <span class="breadcrumb__current" aria-current="page">
                        {{ item.label }}
                      </span>
                    }
                  </li>
                }
              </ol>
            </nav>
          </header>

          <main #conteudoPrincipal class="page" [id]="mainId" tabindex="-1">
            <ng-content />
          </main>
        </div>
      </div>

      <ng-template #usuario><ng-content select="[uiShellUser]" /></ng-template>

      <ng-template #totalDePendencias let-total>
        @if (total > 0) {
          <span class="count-badge" aria-hidden="true">{{ total }}</span>
          <span class="sr-only"
            >&ngsp;{{ total }} {{ total === 1 ? 'pendência' : 'pendências' }}</span
          >
        }
      </ng-template>

      <ui-back-to-top [defaultContainer]="conteudoPrincipal" />

      <!-- Drawer mobile (contrato DS: <dialog class="uni-drawer">) — só montado quando aberto
      para não duplicar dialog.uni-drawer em apps que já usam ui-drawer. -->
      @if (mobileMenuOpen()) {
        <ui-drawer
          [id]="mobileDrawerId"
          [visible]="mobileMenuOpen()"
          heading="Menu"
          ariaLabel="Menu de navegação"
          position="left"
          (closed)="closeMobileMenu()"
        >
          <nav class="uni-drawer__nav" aria-label="Navegação principal">
            @for (group of navGroups(); track group.label) {
              <div class="sidebar__label">{{ group.label }}</div>
              @for (item of group.items; track item.label) {
                @if (item.routerLink && !item.disabled) {
                  <a
                    [routerLink]="item.routerLink"
                    routerLinkActive="is-active"
                    [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                    ariaCurrentWhenActive="page"
                    (click)="closeMobileMenu()"
                  >
                    @if (item.icon) {
                      <i [class]="'pi ' + item.icon" aria-hidden="true"></i>
                    }
                    <span>{{ item.label }}</span>
                    <ng-container
                      [ngTemplateOutlet]="totalDePendencias"
                      [ngTemplateOutletContext]="{ $implicit: item.pendencias }"
                    />
                  </a>
                } @else {
                  <span class="sidebar__link is-disabled" aria-disabled="true">
                    <i [class]="'pi ' + (item.icon ?? 'pi-circle')" aria-hidden="true"></i>
                    <span>{{ item.label }}</span>
                  </span>
                }
              }
            }
          </nav>
          <footer class="sidebar__bottom sidebar__bottom--mobile">
            <ng-container [ngTemplateOutlet]="usuario" />
          </footer>
        </ui-drawer>
      }

      <ui-vlibras-loader />
    </div>
  `,
})
export class AppShellComponent {
  readonly appName = input.required<string>();
  readonly subtitle = input<string>('');
  readonly navGroups = input<readonly UiShellNavGroup[]>([]);
  readonly breadcrumb = input<readonly UiShellBreadcrumbItem[]>([]);
  readonly footerLabel = input<string>('');

  protected readonly mobileMenuOpen = signal(false);
  protected readonly sidebarDesktopOpen = signal(true);
  protected readonly shellId = `ui-shell-${++shellIdSeed}`;
  protected readonly sidebarId = `${this.shellId}-sidebar`;
  protected readonly mainId = `${this.shellId}-main`;
  protected readonly mobileDrawerId = `${this.shellId}-drawer`;

  private readonly injector = inject(Injector);
  private readonly botaoDoMenu = viewChild.required<ElementRef<HTMLButtonElement>>('botaoDoMenu');
  private readonly conteudo = viewChild.required<ElementRef<HTMLElement>>('conteudoPrincipal');

  protected toggleMobileMenu(): void {
    if (this.mobileMenuOpen()) {
      this.closeMobileMenu();
      return;
    }
    // No Safari o clique não foca o botão, e o diálogo, ao fechar, devolve o foco a quem o tinha.
    this.botaoDoMenu().nativeElement.focus();
    this.mobileMenuOpen.set(true);
  }

  protected toggleDesktopSidebar(): void {
    this.sidebarDesktopOpen.update((open) => !open);
  }

  /** O foco só se devolve depois de a gaveta sair da página: aberta, ela não o deixa sair. */
  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
    afterNextRender(
      () =>
        devolverOFocoDoMenu(this.botaoDoMenu().nativeElement, () =>
          levarAoConteudo(this.conteudo().nativeElement),
        ),
      { injector: this.injector },
    );
  }
}
