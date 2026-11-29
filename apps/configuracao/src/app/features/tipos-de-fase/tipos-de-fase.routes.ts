import { Routes } from '@angular/router';

export const TIPOS_DE_FASE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./tipos-de-fase.page').then((m) => m.TiposDeFasePage),
  },
];
