import { Routes } from '@angular/router';

export const DADOS_CANDIDATO_ROUTES: Routes = [
  {
    path: '',
    title: 'Dado do Candidato',
    loadComponent: () => import('./dados-candidato.page').then((m) => m.DadosCandidatoPage),
  },
];
