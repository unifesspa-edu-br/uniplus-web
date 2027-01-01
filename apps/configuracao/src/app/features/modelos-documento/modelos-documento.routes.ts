import type { Routes } from '@angular/router';

export const MODELOS_DOCUMENTO_ROUTES: Routes = [
  {
    path: '',
    title: 'Modelos de documento',
    pathMatch: 'full',
    loadComponent: () => import('./modelos-documento.page').then((m) => m.ModelosDocumentoPage),
  },
  {
    path: 'novo',
    title: 'Cadastrar modelo de documento',
    loadComponent: () =>
      import('./modelo-documento-novo.page').then((m) => m.ModeloDocumentoNovoPage),
  },
  {
    path: ':id',
    title: 'Modelo de documento',
    loadComponent: () =>
      import('./modelo-documento-detalhe.page').then((m) => m.ModeloDocumentoDetalhePage),
  },
];
