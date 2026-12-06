import type { Routes } from '@angular/router';

export const MODELOS_DOCUMENTO_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./modelos-documento.page').then((m) => m.ModelosDocumentoPage),
  },
  {
    path: 'novo',
    loadComponent: () =>
      import('./modelo-documento-novo.page').then((m) => m.ModeloDocumentoNovoPage),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./modelo-documento-detalhe.page').then((m) => m.ModeloDocumentoDetalhePage),
  },
];
