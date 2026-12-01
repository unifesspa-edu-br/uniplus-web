import { Routes } from '@angular/router';

export const DADOS_CANDIDATO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./dados-candidato.page').then((m) => m.DadosCandidatoPage),
  },
];
