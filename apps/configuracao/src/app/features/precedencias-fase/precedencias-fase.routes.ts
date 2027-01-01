import { Routes } from '@angular/router';

export const PRECEDENCIAS_FASE_ROUTES: Routes = [
  {
    path: '',
    title: 'Precedência de Fase',
    loadComponent: () => import('./precedencias-fase.page').then((m) => m.PrecedenciasFasePage),
  },
];
