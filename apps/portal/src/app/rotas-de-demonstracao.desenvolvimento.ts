import { Routes } from '@angular/router';

export const rotasDeDemonstracao: Routes = [
  {
    path: 'demonstracao/texto-formatado',
    title: 'Demonstração do texto formatado',
    loadComponent: () =>
      import('./features/demonstracao/demonstracao-do-texto-formatado.page').then(
        (pagina) => pagina.DemonstracaoDoTextoFormatadoPage,
      ),
  },
];
