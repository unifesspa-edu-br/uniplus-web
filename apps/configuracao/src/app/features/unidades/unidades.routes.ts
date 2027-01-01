import { Routes } from '@angular/router';

export const UNIDADES_ROUTES: Routes = [
  {
    path: '',
    title: 'Unidades',
    loadComponent: () => import('./unidades.page').then((m) => m.UnidadesPage),
  },
];
