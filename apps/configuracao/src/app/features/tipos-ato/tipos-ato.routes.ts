import { Routes } from '@angular/router';

export const TIPOS_ATO_ROUTES: Routes = [
  {
    path: '',
    title: 'Tipo de Ato',
    loadComponent: () => import('./tipos-ato.page').then((m) => m.TiposAtoPage),
  },
];
