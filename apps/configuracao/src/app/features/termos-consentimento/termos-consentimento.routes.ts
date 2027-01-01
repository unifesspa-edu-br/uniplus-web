import { Routes } from '@angular/router';

export const TERMOS_CONSENTIMENTO_ROUTES: Routes = [
  {
    path: '',
    title: 'Termo de Consentimento',
    loadComponent: () =>
      import('./termos-consentimento-list.page').then((m) => m.TermosConsentimentoListPage),
  },
  {
    path: 'novo',
    title: 'Novo termo de consentimento',
    data: {
      breadcrumb: 'Novo termo',
    },
    loadComponent: () =>
      import('./termos-consentimento-detail.page').then((m) => m.TermosConsentimentoDetailPage),
  },
  {
    path: ':id',
    title: 'Editar termo de consentimento',
    data: {
      breadcrumb: 'Editar termo',
    },
    loadComponent: () =>
      import('./termos-consentimento-detail.page').then((m) => m.TermosConsentimentoDetailPage),
  },
];
