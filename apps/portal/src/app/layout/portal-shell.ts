import { MenuPrincipalComponent } from './menu-principal';
import { NAVEGACAO_DO_PORTAL } from './navegacao-do-portal';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { UserHeaderInfoComponent } from '@uniplus/shared-auth/cabecalho';
import {
  A11yMenuComponent,
  BackToTopComponent,
  InstitutionalBarComponent,
  MarcaInstitucionalComponent,
  SkipLinkComponent,
  VlibrasLoaderComponent,
} from '@uniplus/shared-ui/components';
import { mediaQuerySignal } from '@uniplus/shared-core/dom';

interface PortalFooterLinkInterno {
  readonly label: string;
  readonly routerLink?: string;
  readonly requiresAuth?: boolean;
}

interface PortalFooterLinkExterno {
  readonly label: string;
  readonly href: string;
  readonly requiresAuth?: boolean;
}

type PortalFooterLink = PortalFooterLinkInterno | PortalFooterLinkExterno;

interface PortalFooterGroup {
  readonly label: string;
  readonly links: readonly PortalFooterLink[];
}

/**
 * Shell público do Portal do Candidato — layout próprio (ADR-0023 §2),
 * distinto do `ui-app-shell` administrativo por não ter menu lateral. A
 * altura trava no viewport (mesmo contrato do `ui-app-shell`) e só
 * `.portal-scroll` (main + rodapé) rola — a faixa institucional, o topo e a
 * navegação ficam sempre visíveis. Na impressão o shell volta ao fluxo normal e
 * só o conteúdo vai para o papel.
 *
 * Em tela de celular o cabeçalho rola junto com o conteúdo, e em tela baixa
 * (p.ex. zoom alto) a página rola inteira — ver `portal-shell.css` e
 * `docs/modelo-de-rolagem-dos-shells.md`.
 */
@Component({
  selector: 'ptl-portal-shell',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    UserHeaderInfoComponent,
    A11yMenuComponent,
    BackToTopComponent,
    InstitutionalBarComponent,
    MarcaInstitucionalComponent,
    MenuPrincipalComponent,
    SkipLinkComponent,
    VlibrasLoaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // O rodapé vem antes: o recuo que o shell dá a ele em tela média precisa valer sobre o `padding`.
  styleUrls: ['./rodape-do-portal.css', './portal-shell.css'],
  template: `
    <ui-skip-link targetId="portal-main" />
    <div class="portal-area-de-rolagem" tabindex="-1" #areaDeRolagem>
      <ui-institutional-bar>
        <ui-a11y-menu />
        <auth-user-header-info />
      </ui-institutional-bar>

      <header class="topbar portal-topbar u-no-print" role="banner">
        <div class="topbar__brand">
          <a
            class="topbar__link-marca"
            href="https://www.unifesspa.edu.br"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Unifesspa (abre em nova aba)"
          >
            <ui-marca-institucional class="topbar__marca" [rotulada]="true" fundo="tema" />
          </a>
          <a class="topbar__titles" routerLink="/processos">
            <span class="topbar__title">Uni+</span>
            <span class="topbar__subtitle">Portal do Candidato</span>
          </a>
        </div>
        <div class="topbar__actions">
          <ptl-menu-principal [itens]="navItems()" />
        </div>
      </header>

      <nav class="portal-nav u-no-print" aria-label="Navegação principal">
        @for (item of navItems(); track item.label) {
          @if (item.routerLink) {
            <a
              class="portal-nav__link"
              [routerLink]="item.routerLink"
              routerLinkActive="is-active"
              ariaCurrentWhenActive="page"
            >
              <i class="pi {{ item.icon }}" aria-hidden="true"></i>
              {{ item.label }}
            </a>
          } @else {
            <span class="portal-nav__link is-disabled" aria-disabled="true">
              <i class="pi {{ item.icon }}" aria-hidden="true"></i>
              {{ item.label }}
            </span>
          }
        }
      </nav>

      <div class="portal-scroll" tabindex="-1" #portalScroll>
        <main id="portal-main" class="portal-main" tabindex="-1">
          <router-outlet />
        </main>

        <footer class="portal-footer u-no-print">
          <div class="portal-footer__top">
            <div class="portal-footer__brand">
              <span class="portal-footer__brand-mark" aria-hidden="true">U+</span>
              <p>Sistema Unificado de Seleção e Ingresso da UNIFESSPA.</p>
            </div>
            @for (group of footerGroups(); track group.label) {
              <div class="portal-footer__group">
                <p class="portal-footer__group-title">{{ group.label }}</p>
                <ul>
                  @for (link of group.links; track link.label) {
                    <li>
                      @if (enderecoExterno(link); as href) {
                        <a
                          class="portal-footer__externo"
                          [href]="href"
                          rel="noopener noreferrer"
                          target="_blank"
                          [aria-label]="link.label + ' (abre em nova aba)'"
                        >
                          {{ link.label }}
                        </a>
                      } @else if (rotaInterna(link); as rota) {
                        <a [routerLink]="rota">{{ link.label }}</a>
                      } @else {
                        <span class="is-disabled" aria-disabled="true">{{ link.label }}</span>
                      }
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
          <div class="portal-footer__bottom">
            <span>© 2026 Unifesspa — Sistema Uni+ · CTIC</span>
            <span class="portal-footer__badges">
              <a
                routerLink="/acessibilidade"
                aria-label="WCAG 2.1 AA · e-MAG 3.1: declaração de acessibilidade"
              >
                WCAG 2.1 AA · e-MAG 3.1
              </a>
              · Gov.br DS
            </span>
          </div>
        </footer>
      </div>
    </div>

    <footer
      class="portal-faixa-inferior u-no-print"
      aria-label="Ações de acessibilidade e navegação"
    >
      <ui-vlibras-loader />
      <ui-back-to-top
        [defaultContainer]="quemRola(areaDeRolagem, portalScroll)"
        [focoAoTopo]="portalScroll"
      />
    </footer>
  `,
})
export class PortalShellComponent {
  private readonly userContext = inject(UserContextService);
  private readonly document = inject(DOCUMENT);

  /** Mesmo limiar do `@media (max-height)` em portal-shell.css. */
  private static readonly ALTURA_JANELA_BAIXA = '(max-height: 500px)';
  private static readonly LARGURA_DE_CELULAR = '(max-width: 767px)';

  protected readonly paginaRaiz = this.document.documentElement;
  private readonly rolaPelaPagina = mediaQuerySignal(PortalShellComponent.ALTURA_JANELA_BAIXA);
  private readonly telaDeCelular = mediaQuerySignal(PortalShellComponent.LARGURA_DE_CELULAR);

  private readonly allFooterGroups: readonly PortalFooterGroup[] = [
    {
      label: 'Candidato',
      links: [
        { label: 'Editais', routerLink: '/processos' },
        { label: 'Minhas inscrições', routerLink: '/inscricao', requiresAuth: true },
        { label: 'Meus agendamentos', routerLink: '/meus-agendamentos', requiresAuth: true },
      ],
    },
    {
      label: 'Institucional',
      links: [
        { label: 'Centro de Processos Seletivos', href: 'https://ceps.unifesspa.edu.br' },
        { label: 'Centro de Gestão Acadêmica', href: 'https://cga.unifesspa.edu.br' },
        {
          label: 'Calendário acadêmico',
          href: 'https://cga.unifesspa.edu.br/documentos/calend%C3%A1rio-acad%C3%AAmico.html',
        },
      ],
    },
    {
      label: 'Acessibilidade',
      links: [
        { label: 'Mapa do site' },
        { label: 'Política de privacidade' },
        { label: 'Acessibilidade', routerLink: '/acessibilidade' },
      ],
    },
  ];

  /** O elemento que rola agora, que o «voltar ao topo» acompanha: os mesmos cortes do CSS. */
  protected quemRola(areaDoShell: HTMLElement, areaDoConteudo: HTMLElement): HTMLElement {
    if (this.rolaPelaPagina()) return this.paginaRaiz;
    return this.telaDeCelular() ? areaDoShell : areaDoConteudo;
  }

  protected enderecoExterno(link: PortalFooterLink): string | null {
    return 'href' in link ? link.href : null;
  }

  protected rotaInterna(link: PortalFooterLink): string | null {
    return 'routerLink' in link ? (link.routerLink ?? null) : null;
  }

  // "Meu perfil" fica no menu do avatar; "Documentos" aguarda conteúdo antes de entrar no menu.
  protected readonly navItems = computed(() =>
    NAVEGACAO_DO_PORTAL.filter((item) => !item.requiresAuth || this.userContext.isAuthenticated()),
  );

  protected readonly footerGroups = computed(() =>
    this.allFooterGroups.map((group) => ({
      ...group,
      links: group.links.filter((link) => !link.requiresAuth || this.userContext.isAuthenticated()),
    })),
  );
}
