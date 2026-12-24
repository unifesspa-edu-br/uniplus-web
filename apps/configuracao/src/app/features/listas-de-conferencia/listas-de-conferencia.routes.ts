import { Routes } from '@angular/router';

/** A listagem das listas de conferência. */
export const LISTAS_DE_CONFERENCIA_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./listas-de-conferencia.page').then((m) => m.ListasDeConferenciaPage),
  },
];
