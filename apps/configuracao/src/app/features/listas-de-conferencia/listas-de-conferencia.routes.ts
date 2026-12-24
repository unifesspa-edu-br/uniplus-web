import { Routes } from '@angular/router';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { permissaoGuard } from '@uniplus/shared-auth/guards';

/** A listagem das listas de conferência, e cada lista em tela própria. */
export const LISTAS_DE_CONFERENCIA_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./listas-de-conferencia.page').then((m) => m.ListasDeConferenciaPage),
  },
  {
    path: 'nova',
    canActivate: [permissaoGuard(PERMISSAO.configuracao.listasDeConferenciaManter)],
    data: { breadcrumb: 'Nova lista' },
    loadComponent: () =>
      import('./lista-de-conferencia.page').then((m) => m.ListaDeConferenciaPage),
  },
  {
    path: ':id',
    data: { breadcrumb: 'Lista de conferência' },
    loadComponent: () =>
      import('./lista-de-conferencia.page').then((m) => m.ListaDeConferenciaPage),
  },
];
