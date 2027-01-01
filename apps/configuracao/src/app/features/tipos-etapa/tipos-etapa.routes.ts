import { Routes } from '@angular/router';

export const TIPOS_ETAPA_ROUTES: Routes = [
  {
    path: '',
    title: 'Tipo de Etapa',
    loadComponent: () => import('./tipos-etapa.page').then((m) => m.TiposEtapaPage),
  },
];
