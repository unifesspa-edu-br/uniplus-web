import { Routes } from '@angular/router';

export const RECURSOS_ACESSIBILIDADE: Routes = [
  {
    path: '',
    title: 'Recurso de Acessibilidade',
    loadComponent: () =>
      import('./recursos-acessibilidade-list.page').then((m) => m.RecursosAcessibilidadeListPage),
  },
];
