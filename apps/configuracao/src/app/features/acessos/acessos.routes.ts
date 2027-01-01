import { EtapaDaVersao } from '@uniplus/shared-data/autorizacao';
import { Routes } from '@angular/router';
import { permissaoGuard } from '@uniplus/shared-auth/guards';
import {
  PERMISSOES_DA_CONCESSAO,
  PERMISSOES_DA_JANELA_DE_MIGRACAO,
  PERMISSOES_DA_PROVIDENCIA,
  PERMISSOES_DA_RECLASSIFICACAO,
  PERMISSOES_DA_REVISAO,
  PERMISSOES_DAS_TELAS,
} from '../../acesso/permissoes-das-telas';
import { aguardarPermissoes } from './guardas-de-acesso';

export const ACESSOS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [aguardarPermissoes],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'pedidos' },
      {
        path: 'pedidos',
        title: 'Meus pedidos de acesso',
        data: { breadcrumb: 'Meus pedidos', fila: 'meus' },
        loadComponent: () => import('./pedidos.page').then((m) => m.PedidosPage),
      },
      {
        path: 'pedidos/novo',
        title: 'Pedir acesso',
        data: { breadcrumb: 'Pedir acesso' },
        loadComponent: () => import('./pedir-acesso.page').then((m) => m.PedirAcessoPage),
      },
      {
        path: 'pedidos/:id',
        title: 'Pedido de acesso',
        data: { breadcrumb: 'Pedido de acesso' },
        loadComponent: () => import('./pedido-detalhe.page').then((m) => m.PedidoDetalhePage),
      },
      {
        path: 'providencias',
        title: 'Providências sobre concessões',
        canActivate: [permissaoGuard(...PERMISSOES_DA_PROVIDENCIA)],
        data: { breadcrumb: 'Providências sobre concessões' },
        loadComponent: () =>
          import('./providencias/providencias.page').then((m) => m.ProvidenciasPage),
      },
      {
        path: 'providencias/:id',
        title: 'Providência sobre concessão',
        canActivate: [permissaoGuard(...PERMISSOES_DA_PROVIDENCIA)],
        data: { breadcrumb: 'Providência' },
        loadComponent: () =>
          import('./providencias/providencia-detalhe.page').then((m) => m.ProvidenciaDetalhePage),
      },
      {
        path: 'fila-do-gestor',
        title: 'Fila da gestão de acessos',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/fila-do-gestor'])],
        data: { breadcrumb: 'Fila da gestão de acessos', fila: 'gestor' },
        loadComponent: () => import('./pedidos.page').then((m) => m.PedidosPage),
      },
      {
        path: 'fila-da-protecao-de-dados',
        title: 'Fila do Representante do controlador',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/fila-da-protecao-de-dados'])],
        data: { breadcrumb: 'Fila do Representante do controlador', fila: 'protecao_de_dados' },
        loadComponent: () => import('./pedidos.page').then((m) => m.PedidosPage),
      },
      {
        path: 'historico',
        title: 'Histórico de pedidos',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/historico'])],
        data: { breadcrumb: 'Histórico de pedidos', fila: 'todos' },
        loadComponent: () => import('./pedidos.page').then((m) => m.PedidosPage),
      },
      {
        path: 'concessoes',
        title: 'Concessões de acesso',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/concessoes'])],
        data: { breadcrumb: 'Concessões' },
        loadComponent: () => import('./concessoes.page').then((m) => m.ConcessoesPage),
      },
      {
        path: 'concessoes/:id',
        title: 'Concessão de acesso',
        canActivate: [permissaoGuard(...PERMISSOES_DA_CONCESSAO)],
        data: { breadcrumb: 'Concessão de acesso' },
        loadComponent: () => import('./concessao-detalhe.page').then((m) => m.ConcessaoDetalhePage),
      },
      {
        path: 'perfis',
        title: 'Perfis de acesso',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/perfis'])],
        data: { breadcrumb: 'Perfis de acesso' },
        loadComponent: () => import('./perfis.page').then((m) => m.PerfisPage),
      },
      {
        path: 'versoes-de-perfil/gestao-de-acessos',
        title: 'Versões de perfil na gestão de acessos',
        canActivate: [
          permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/versoes-de-perfil/gestao-de-acessos']),
        ],
        data: {
          breadcrumb: 'Versões de perfil na gestão de acessos',
          etapa: EtapaDaVersao.GESTAO_DE_ACESSOS,
        },
        loadComponent: () =>
          import('./versoes/fila-de-versoes.page').then((m) => m.FilaDeVersoesPage),
      },
      {
        path: 'versoes-de-perfil/protecao-de-dados',
        title: 'Versões de perfil na proteção de dados',
        canActivate: [
          permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/versoes-de-perfil/protecao-de-dados']),
        ],
        data: {
          breadcrumb: 'Versões de perfil na proteção de dados',
          etapa: EtapaDaVersao.PROTECAO_DE_DADOS,
        },
        loadComponent: () =>
          import('./versoes/fila-de-versoes.page').then((m) => m.FilaDeVersoesPage),
      },
      {
        path: 'janelas-de-migracao/gestao-de-acessos',
        title: 'Revisões das concessões na gestão de acessos',
        canActivate: [
          permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/janelas-de-migracao/gestao-de-acessos']),
        ],
        data: {
          breadcrumb: 'Revisões das concessões na gestão de acessos',
          etapa: EtapaDaVersao.GESTAO_DE_ACESSOS,
        },
        loadComponent: () =>
          import('./janela/fila-de-janelas.page').then((m) => m.FilaDeJanelasPage),
      },
      {
        path: 'janelas-de-migracao/protecao-de-dados',
        title: 'Revisões das concessões na proteção de dados',
        canActivate: [
          permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/janelas-de-migracao/protecao-de-dados']),
        ],
        data: {
          breadcrumb: 'Revisões das concessões na proteção de dados',
          etapa: EtapaDaVersao.PROTECAO_DE_DADOS,
        },
        loadComponent: () =>
          import('./janela/fila-de-janelas.page').then((m) => m.FilaDeJanelasPage),
      },
      {
        path: 'reclassificacoes/gestao-de-acessos',
        title: 'Reclassificações na gestão de acessos',
        canActivate: [
          permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/reclassificacoes/gestao-de-acessos']),
        ],
        data: {
          breadcrumb: 'Reclassificações na gestão de acessos',
          etapa: EtapaDaVersao.GESTAO_DE_ACESSOS,
        },
        loadComponent: () =>
          import('./reclassificacao/fila-de-reclassificacoes.page').then(
            (m) => m.FilaDeReclassificacoesPage,
          ),
      },
      {
        path: 'reclassificacoes/protecao-de-dados',
        title: 'Reclassificações na proteção de dados',
        canActivate: [
          permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/reclassificacoes/protecao-de-dados']),
        ],
        data: {
          breadcrumb: 'Reclassificações na proteção de dados',
          etapa: EtapaDaVersao.PROTECAO_DE_DADOS,
        },
        loadComponent: () =>
          import('./reclassificacao/fila-de-reclassificacoes.page').then(
            (m) => m.FilaDeReclassificacoesPage,
          ),
      },
      {
        path: 'reclassificacoes/:id',
        title: 'Reclassificação',
        canActivate: [permissaoGuard(...PERMISSOES_DA_RECLASSIFICACAO)],
        data: { breadcrumb: 'Reclassificação' },
        loadComponent: () =>
          import('./reclassificacao/reclassificacao-detalhe.page').then(
            (m) => m.ReclassificacaoDetalhePage,
          ),
      },
      {
        path: 'governanca/divergencias',
        title: 'Divergências da governança',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/governanca/divergencias'])],
        data: { breadcrumb: 'Divergências da governança' },
        loadComponent: () =>
          import('./reclassificacao/divergencias-da-governanca.page').then(
            (m) => m.DivergenciasDaGovernancaPage,
          ),
      },
      {
        path: 'termo-de-responsabilidade',
        title: 'Termo de confidencialidade e responsabilidade',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/termo-de-responsabilidade'])],
        data: { breadcrumb: 'Termo de confidencialidade e responsabilidade' },
        loadComponent: () =>
          import('./termo/publicacao-do-termo.page').then((m) => m.PublicacaoDoTermoPage),
      },
      {
        path: 'revisoes',
        title: 'Revisões de acesso',
        canActivate: [permissaoGuard(...PERMISSOES_DA_REVISAO)],
        data: { breadcrumb: 'Revisões de acesso' },
        loadComponent: () => import('./revisoes/revisoes.page').then((m) => m.RevisoesPage),
      },
      {
        path: 'revisoes/:id',
        title: 'Revisão de acessos',
        canActivate: [permissaoGuard(...PERMISSOES_DA_REVISAO)],
        data: { breadcrumb: 'Revisão de acessos' },
        loadComponent: () =>
          import('./revisoes/revisao-detalhe.page').then((m) => m.RevisaoDetalhePage),
      },
      {
        path: 'perfis/:id/janela',
        title: 'Revisão das concessões do perfil',
        canActivate: [permissaoGuard(...PERMISSOES_DA_JANELA_DE_MIGRACAO)],
        data: { breadcrumb: 'Revisão das concessões do perfil' },
        loadComponent: () =>
          import('./janela/janela-da-migracao.page').then((m) => m.JanelaDaMigracaoPage),
      },
      {
        path: 'perfis/:id',
        title: 'Perfil de acesso',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/perfis'])],
        data: { breadcrumb: 'Perfil de acesso' },
        loadComponent: () =>
          import('./versoes/perfil-detalhe.page').then((m) => m.PerfilDetalhePage),
      },
      {
        path: 'perfis/:id/versoes/:versaoId',
        title: 'Perfil de acesso',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['acessos/perfis'])],
        data: { breadcrumb: 'Versão do perfil de acesso' },
        loadComponent: () =>
          import('./versoes/perfil-detalhe.page').then((m) => m.PerfilDetalhePage),
      },
    ],
  },
];
