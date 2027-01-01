import { Routes } from '@angular/router';
import { permissaoGuard } from '@uniplus/shared-auth/guards';

import { PERMISSOES_DO_COMPROVANTE_DA_INSCRICAO } from '../../acesso/permissoes-das-telas';

/**
 * As telas da inscrição de um processo, abaixo de `/processo-seletivo/:id/inscricoes`: o detalhe de
 * uma inscrição em `:inscricaoId` e o comprovante de cada envio dela em
 * `:inscricaoId/comprovantes/:numero`. A lista não mora aqui: é a aba Inscrições do acompanhamento,
 * e o endereço antigo dela é redirecionado em `app.routes.ts`. Todas herdam a permissão de consultar
 * as inscrições do processo; o comprovante exige também a de emitir, e quem não a tem vai a "Acesso
 * negado" como em qualquer rota guardada do app.
 */
export const INSCRICOES_DO_PROCESSO_ROUTES: Routes = [
  {
    path: ':inscricaoId',
    title: 'Inscrição',
    loadComponent: () =>
      import('./detalhe-da-inscricao.page').then((m) => m.DetalheDaInscricaoPage),
    data: { breadcrumb: 'Inscrição' },
  },
  {
    path: ':inscricaoId/comprovantes/:numero',
    title: 'Comprovante de inscrição',
    canActivate: [permissaoGuard(...PERMISSOES_DO_COMPROVANTE_DA_INSCRICAO)],
    loadComponent: () =>
      import('./comprovante/comprovante-da-inscricao.page').then(
        (m) => m.ComprovanteDaInscricaoPage,
      ),
    data: { breadcrumb: 'Comprovante' },
  },
];
