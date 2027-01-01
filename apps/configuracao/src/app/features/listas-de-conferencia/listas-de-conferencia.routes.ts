import { Routes } from '@angular/router';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { permissaoGuard } from '@uniplus/shared-auth/guards';

/** A listagem das listas de conferência, e cada lista em tela própria. */
export const LISTAS_DE_CONFERENCIA_ROUTES: Routes = [
  {
    path: '',
    title: 'Listas de conferência',
    loadComponent: () =>
      import('./listas-de-conferencia.page').then((m) => m.ListasDeConferenciaPage),
  },
  {
    path: 'nova',
    title: 'Nova lista de conferência',
    canActivate: [permissaoGuard(PERMISSAO.configuracao.listasDeConferenciaManter)],
    data: { breadcrumb: 'Nova lista' },
    loadComponent: () =>
      import('./lista-de-conferencia.page').then((m) => m.ListaDeConferenciaPage),
  },
  {
    path: ':id',
    title: 'Lista de conferência',
    data: { breadcrumb: 'Lista de conferência' },
    loadComponent: () =>
      import('./lista-de-conferencia.page').then((m) => m.ListaDeConferenciaPage),
  },
];
