import { Routes } from '@angular/router';

const TITULO = 'Manifestação de interesse';

export const MANIFESTACOES_DE_INTERESSE_ROUTES: Routes = [
  {
    path: '',
    title: TITULO,
    loadComponent: () =>
      import('../chamadas/processos-com-chamadas.page').then((m) => m.ProcessosComChamadasPage),
    data: {
      titulo: TITULO,
      descricao: 'Escolha o processo para registrar o prazo ou ver quem confirmou o interesse.',
    },
  },
  {
    path: ':processoId',
    title: TITULO,
    loadComponent: () =>
      import('../chamadas/fases-do-processo.page').then((m) => m.FasesDoProcessoPage),
    data: { titulo: TITULO },
  },
  {
    path: ':processoId/:faseChave',
    title: TITULO,
    loadComponent: () =>
      import('./manifestacao-de-interesse.page').then((m) => m.ManifestacaoDeInteressePage),
  },
];
