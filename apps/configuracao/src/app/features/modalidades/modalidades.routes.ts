import { Routes } from '@angular/router';

export const MODALIDADES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./modalidades-list.page').then((m) => m.ModalidadesListPage),
  },
  {
    path: ':id',
    data: { breadcrumb: 'Modalidade' },
    loadComponent: () => import('./modalidade.page').then((m) => m.ModalidadePage),
  },
];
