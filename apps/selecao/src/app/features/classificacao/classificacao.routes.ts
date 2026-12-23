import { Routes } from '@angular/router';

/** As telas da classificação de um processo, abaixo de `/processo-seletivo/:id/classificacao`. */
export const CLASSIFICACAO_DO_PROCESSO_ROUTES: Routes = [
  {
    path: '',
    title: 'Classificação',
    loadComponent: () =>
      import('./itens-do-resultado/itens-do-resultado.page').then((m) => m.ItensDoResultadoPage),
  },
  {
    path: ':produtoId',
    title: 'Cálculo da classificação',
    loadComponent: () =>
      import('./calculos-do-item/calculos-do-item.page').then((m) => m.CalculosDoItemPage),
  },
];
