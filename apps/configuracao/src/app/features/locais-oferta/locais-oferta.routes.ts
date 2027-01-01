import { Routes } from '@angular/router';

export const LOCAIS_OFERTA_ROUTES: Routes = [
  {
    path: '',
    title: 'Locais de oferta',
    loadComponent: () => import('./locais-oferta.page').then((m) => m.LocaisOfertaPage),
  },
];
