import { Routes } from '@angular/router';

export const INSTITUICAO_ROUTES: Routes = [
  {
    path: '',
    title: 'Instituição',
    loadComponent: () => import('./instituicao.page').then((m) => m.InstituicaoPage),
  },
];
