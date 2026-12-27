import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { UserHeaderInfoComponent } from '@uniplus/shared-auth/cabecalho';
import {
  AppShellComponent,
  type UiShellNavGroup,
  type UiShellNavItem,
} from '@uniplus/shared-ui/shell';
import { PERMISSOES_DA_MANIFESTACAO } from '../features/manifestacoes-de-interesse/permissoes-da-manifestacao';

@Component({
  selector: 'ing-layout',
  standalone: true,
  imports: [RouterOutlet, UserHeaderInfoComponent, AppShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-app-shell
      appName="Ingresso — Uni+"
      subtitle="Chamadas, convocações e matrículas"
      footerLabel="CGA — Unifesspa"
      [navGroups]="navGroups()"
    >
      <auth-user-header-info uiShellActions />
      <router-outlet />
    </ui-app-shell>
  `,
})
export class LayoutComponent {
  private readonly permissoes = inject(PermissoesService);

  protected readonly navGroups = computed<readonly UiShellNavGroup[]>(() => [
    {
      label: 'Navegação',
      items: [
        { label: 'Dashboard', routerLink: '/dashboard', exact: true },
        ...this.itemDasChamadas(),
        ...this.itensDaManifestacao(),
        { label: 'Matrículas', routerLink: '/matriculas' },
      ],
    },
  ]);

  private itemDasChamadas() {
    const consulta = this.permissoes.temAlguma(PERMISSAO.ingresso.chamadasConsultar);
    return consulta ? [{ label: 'Chamadas', routerLink: '/chamadas' }] : [];
  }

  private itensDaManifestacao(): readonly UiShellNavItem[] {
    return this.permissoes.temAlguma(...PERMISSOES_DA_MANIFESTACAO)
      ? [{ label: 'Manifestação de interesse', routerLink: '/manifestacoes-de-interesse' }]
      : [];
  }
}
