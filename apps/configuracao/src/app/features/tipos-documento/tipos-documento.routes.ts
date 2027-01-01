import { Routes } from '@angular/router';

export const TIPOS_DOCUMENTO_ROUTES: Routes = [
  {
    path: '',
    title: 'Tipo de Documento',
    loadComponent: () => import('./tipos-documento.page').then((m) => m.TiposDocumentoPage),
  },
];
