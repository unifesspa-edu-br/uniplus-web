import { Routes } from '@angular/router';

/** As telas do resultado preliminar, abaixo de `/processo-seletivo/:id/resultados-preliminares`. */
export const RESULTADO_PRELIMINAR_ROUTES: Routes = [
  {
    path: '',
    title: 'Resultado preliminar',
    loadComponent: () =>
      import('./lista/resultados-preliminares.page').then((m) => m.ResultadosPreliminaresPage),
  },
];
