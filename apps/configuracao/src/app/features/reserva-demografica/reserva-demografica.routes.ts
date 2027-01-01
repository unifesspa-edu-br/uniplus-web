import { Routes } from '@angular/router';

export const RESERVA_DEMOGRAFICA_ROUTES: Routes = [
  {
    path: '',
    title: 'Reserva demográfica',
    loadComponent: () =>
      import('./reserva-demografica-list.page').then((m) => m.ReservaDemograficaListPage),
  },
];
