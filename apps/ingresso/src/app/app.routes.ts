import { Routes } from '@angular/router';
import { AccessDeniedComponent } from '@uniplus/shared-auth/components';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import type { ModuloDePermissao } from '@uniplus/shared-auth/bootstrap';
import {
  acessoNegadoGuard,
  authGuard,
  permissaoGuard,
  permissaoNoModuloGuard,
} from '@uniplus/shared-auth/guards';
import { PERMISSOES_DA_MANIFESTACAO } from './features/manifestacoes-de-interesse/permissoes-da-manifestacao';

/**
 * O backoffice abre a quem tem permissão em algum módulo e fecha a quem tem só a sessão
 * (candidato, por exemplo). Cada tela do Ingresso exige a sua.
 */
const MODULOS_DO_CATALOGO = Object.keys(PERMISSAO) as ModuloDePermissao[];

export const appRoutes: Routes = [
  {
    path: 'acesso-negado',
    title: 'Acesso negado',
    canActivate: [acessoNegadoGuard],
    component: AccessDeniedComponent,
  },
  {
    // Backoffice Ingresso: todas as rotas exigem autenticação e alguma permissão efetiva.
    path: '',
    loadComponent: () => import('./layout/layout').then((m) => m.LayoutComponent),
    canActivate: [authGuard, permissaoNoModuloGuard(...MODULOS_DO_CATALOGO)],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        path: 'chamadas',
        canActivate: [permissaoGuard(PERMISSAO.ingresso.chamadasConsultar)],
        loadChildren: () =>
          import('./features/chamadas/chamadas.routes').then((m) => m.CHAMADAS_ROUTES),
      },
      {
        path: 'manifestacoes-de-interesse',
        canActivate: [permissaoGuard(...PERMISSOES_DA_MANIFESTACAO)],
        loadChildren: () =>
          import('./features/manifestacoes-de-interesse/manifestacoes-de-interesse.routes').then(
            (m) => m.MANIFESTACOES_DE_INTERESSE_ROUTES,
          ),
      },
      {
        path: 'matriculas',
        loadChildren: () =>
          import('./features/matriculas/matriculas.routes').then((m) => m.MATRICULAS_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
