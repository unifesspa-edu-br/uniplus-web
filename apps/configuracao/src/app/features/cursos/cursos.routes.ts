import { Routes } from '@angular/router';

export const CURSOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Curso',
    loadComponent: () => import('./cursos.page').then((m) => m.CursosPage),
  },
];
