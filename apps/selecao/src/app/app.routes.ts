import { Routes } from '@angular/router';
import { AccessDeniedComponent } from '@uniplus/shared-auth/components';
import { acessoNegadoGuard, authGuard, permissaoGuard } from '@uniplus/shared-auth/guards';
import {
  PERMISSOES_DAS_INSCRICOES_DO_PROCESSO,
  PERMISSOES_DAS_TELAS,
} from './acesso/permissoes-das-telas';
import {
  enderecoAntigoDaListaDeInscricoes,
  redirecionaEntradaAntigaParaPainel,
  redirecionaListaAntigaParaAba,
} from './acesso/acompanhamento.guard';
import {
  podeAnalisarDocumentos,
  podeDecidirAHomologacao,
  podeEntrarNasNotasDoEnem,
  podePreAnalisar,
} from './acesso/capacidades-na-banca';
import { capacidadeNaBancaGuard } from './acesso/capacidade-na-banca.guard';
import { saidaComTextoNaoEnviadoGuard } from './features/analise-documental/saida-com-texto-nao-enviado.guard';
import { PRE_ANALISE, TRABALHO_DA_BANCA } from './features/analise-documental/trabalho-da-banca';

export const appRoutes: Routes = [
  {
    // Página de 403 — acessível sem permissão específica, só com sessão.
    path: 'acesso-negado',
    canActivate: [acessoNegadoGuard],
    component: AccessDeniedComponent,
  },
  {
    // Backoffice Seleção: todas as rotas exigem autenticação. O painel só pede a sessão; as demais
    // entradas pedem a permissão efetiva que a API declara para elas (`PERMISSOES_DAS_TELAS`).
    path: '',
    loadComponent: () => import('./layout/layout').then((m) => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        // Página contextual do acompanhamento: basta a sessão; a API decide a leitura do processo.
        path: 'acompanhamento/processos/:id',
        loadComponent: () =>
          import('./features/acompanhamento/processo/acompanhamento-do-processo.page').then(
            (m) => m.AcompanhamentoDoProcessoPage,
          ),
      },
      {
        // A lista das inscrições virou a aba Inscrições do acompanhamento. Só o endereço exato da
        // lista é redirecionado; o detalhe e os comprovantes seguem na rota abaixo, com a proteção.
        matcher: enderecoAntigoDaListaDeInscricoes,
        redirectTo: redirecionaListaAntigaParaAba,
      },
      {
        // Antes de `processo-seletivo`, que exige configurar o processo: ver as inscrições tem
        // permissão própria.
        path: 'processo-seletivo/:id/inscricoes',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_INSCRICOES_DO_PROCESSO)],
        loadChildren: () =>
          import('./features/inscricoes/inscricoes.routes').then(
            (m) => m.INSCRICOES_DO_PROCESSO_ROUTES,
          ),
      },
      {
        // Antes de `processo-seletivo` pelo mesmo motivo: quem gera o envio ou importa o retorno do
        // INEP chega aqui pela designação na banca, sem poder configurar o processo. A guarda lê de
        // novo ao trocar o processo, porque a página não é recriada.
        path: 'processo-seletivo/:id/notas-do-enem',
        canActivate: [capacidadeNaBancaGuard(podeEntrarNasNotasDoEnem)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/processo-seletivo/notas-do-enem/notas-do-enem.page').then(
            (m) => m.NotasDoEnemPage,
          ),
        data: { breadcrumb: 'Notas do ENEM' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/bancas/:bancaId/decisao-da-homologacao',
        canActivate: [capacidadeNaBancaGuard(podeDecidirAHomologacao)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/homologacao/decisao-das-inscricoes/decisao-das-inscricoes.page').then(
            (m) => m.DecisaoDasInscricoesPage,
          ),
        data: { breadcrumb: 'Decisão das inscrições' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/analise-documental',
        canActivate: [capacidadeNaBancaGuard(podeAnalisarDocumentos)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/analise-documental/analise-documental.page').then(
            (m) => m.AnaliseDocumentalPage,
          ),
        data: { breadcrumb: 'Análise documental' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/analise-documental/:avaliacaoId',
        canActivate: [capacidadeNaBancaGuard(podeAnalisarDocumentos)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/analise-documental/cadastro/cadastro-da-banca.page').then(
            (m) => m.CadastroDaBancaPage,
          ),
        data: { breadcrumb: 'Cadastro para análise' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/pre-analise',
        canActivate: [capacidadeNaBancaGuard(podePreAnalisar)],
        runGuardsAndResolvers: 'paramsChange',
        providers: [{ provide: TRABALHO_DA_BANCA, useValue: PRE_ANALISE }],
        loadComponent: () =>
          import('./features/analise-documental/analise-documental.page').then(
            (m) => m.AnaliseDocumentalPage,
          ),
        data: { breadcrumb: 'Pré-análise dos documentos' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/pre-analise/:avaliacaoId',
        canActivate: [capacidadeNaBancaGuard(podePreAnalisar)],
        canDeactivate: [saidaComTextoNaoEnviadoGuard],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/analise-documental/pre-analise/cadastro-da-pre-analise.page').then(
            (m) => m.CadastroDaPreAnalisePage,
          ),
        data: { breadcrumb: 'Cadastro para pré-análise' },
      },
      {
        path: 'processo-seletivo',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['processo-seletivo'])],
        loadChildren: () =>
          import('./features/processo-seletivo/processo-seletivo.routes').then(
            (m) => m.PROCESSO_SELETIVO_ROUTES,
          ),
      },
      // As entradas isoladas antigas levam ao painel; subrotas seguem para o destino e a proteção
      // que já têm. `/inscricoes` não tem subrotas: o resto cai no coringa.
      {
        path: 'inscricoes',
        pathMatch: 'full',
        canActivate: [redirecionaEntradaAntigaParaPainel],
        children: [],
      },
      {
        path: 'homologacao',
        canActivate: [
          redirecionaEntradaAntigaParaPainel,
          permissaoGuard(...PERMISSOES_DAS_TELAS.homologacao),
        ],
        loadChildren: () =>
          import('./features/homologacao/homologacao.routes').then((m) => m.HOMOLOGACAO_ROUTES),
      },
      {
        path: 'notas',
        canActivate: [
          redirecionaEntradaAntigaParaPainel,
          permissaoGuard(...PERMISSOES_DAS_TELAS.notas),
        ],
        loadChildren: () => import('./features/notas/notas.routes').then((m) => m.NOTAS_ROUTES),
      },
      {
        path: 'classificacao',
        canActivate: [
          redirecionaEntradaAntigaParaPainel,
          permissaoGuard(...PERMISSOES_DAS_TELAS.classificacao),
        ],
        loadChildren: () =>
          import('./features/classificacao/classificacao.routes').then(
            (m) => m.CLASSIFICACAO_ROUTES,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
