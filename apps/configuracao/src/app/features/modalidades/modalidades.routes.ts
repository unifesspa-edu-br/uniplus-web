import { Routes } from '@angular/router';

export const MODALIDADES_ROUTES: Routes = [
  {
    path: '',
    title: 'Modalidade de concorrência',
    loadComponent: () => import('./modalidades-list.page').then((m) => m.ModalidadesListPage),
  },
  {
    path: ':id',
    title: 'Modalidade',
    data: { breadcrumb: 'Modalidade' },
    loadComponent: () => import('./modalidade.page').then((m) => m.ModalidadePage),
  },
];
