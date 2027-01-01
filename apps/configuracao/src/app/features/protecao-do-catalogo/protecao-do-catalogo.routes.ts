import { Routes } from '@angular/router';

export const PROTECAO_DO_CATALOGO_ROUTES: Routes = [
  {
    path: '',
    title: 'Proteção de dados dos tipos de documento e dos dados do candidato',
    loadComponent: () =>
      import('./protecao-do-catalogo.page').then((m) => m.ProtecaoDoCatalogoPage),
  },
];
