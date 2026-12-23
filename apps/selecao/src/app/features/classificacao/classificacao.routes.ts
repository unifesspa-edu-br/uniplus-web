import { Routes } from '@angular/router';
import { ClassificacaoComponent } from './classificacao';

export const CLASSIFICACAO_ROUTES: Routes = [{ path: '', component: ClassificacaoComponent }];

/** As telas da classificação de um processo, abaixo de `/processo-seletivo/:id/classificacao`. */
export const CLASSIFICACAO_DO_PROCESSO_ROUTES: Routes = [
  {
    path: ':produtoId/pendencias',
    loadComponent: () =>
      import('./pendencias-do-calculo/pendencias-do-calculo.page').then(
        (m) => m.PendenciasDoCalculoPage,
      ),
    data: { breadcrumb: 'Pendências do cálculo' },
  },
];
