import { Routes } from '@angular/router';

export const TIPOS_PROCESSO_ROUTES: Routes = [
  {
    path: '',
    title: 'Tipo de Processo Seletivo',
    loadComponent: () => import('./tipos-processo.page').then((m) => m.TiposProcessoPage),
  },
];
