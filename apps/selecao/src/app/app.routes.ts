import { Routes } from '@angular/router';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { AccessDeniedComponent } from '@uniplus/shared-auth/components';
import { acessoNegadoGuard, authGuard, permissaoGuard } from '@uniplus/shared-auth/guards';
import {
  PERMISSOES_DAS_INSCRICOES_DO_PROCESSO,
  PERMISSOES_DAS_TELAS,
  PERMISSOES_DA_CLASSIFICACAO_DO_PROCESSO,
  PERMISSOES_DOS_CONVOCADOS_DA_BIOPSICOSSOCIAL,
  PERMISSOES_DO_RESULTADO_PRELIMINAR,
} from './acesso/permissoes-das-telas';
import {
  enderecoAntigoDaListaDeInscricoes,
  redirecionaEntradaAntigaParaPainel,
  redirecionaListaAntigaParaAba,
} from './acesso/acompanhamento.guard';
import {
  podeAbrirSessoes,
  podeAnalisarDocumentos,
  podeDecidirAHomologacao,
  podeEmitirParecerDaClassificacao,
  podeEntrarNasNotasDoEnem,
  podePreAnalisar,
  podeVotarNaBanca,
} from './acesso/capacidades-na-banca';
import {
  capacidadeNaBancaDeRecursoGuard,
  capacidadeNaBancaGuard,
} from './acesso/capacidade-na-banca.guard';
import { saidaComTextoNaoEnviadoGuard } from './features/comum-das-bancas/saida-com-texto-nao-enviado.guard';
import {
  PRE_ANALISE,
  TRABALHO_DA_BANCA,
  VOTACAO_DA_BANCA,
} from './features/analise-documental/trabalho-da-banca';

export const appRoutes: Routes = [
  {
    // Página de 403 — acessível sem permissão específica, só com sessão.
    path: 'acesso-negado',
    title: 'Acesso negado',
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
        path: 'minhas-designacoes',
        title: 'Minhas designações',
        data: { breadcrumb: 'Minhas designações' },
        loadComponent: () =>
          import('./features/minhas-designacoes/minhas-designacoes.page').then(
            (m) => m.MinhasDesignacoesPage,
          ),
      },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        // Página contextual do acompanhamento: basta a sessão; a API decide a leitura do processo.
        path: 'acompanhamento/processos/:id',
        title: 'Acompanhamento',
        loadComponent: () =>
          import('./features/acompanhamento/processo/acompanhamento-do-processo.page').then(
            (m) => m.AcompanhamentoDoProcessoPage,
          ),
      },
      {
        // As pessoas de cada análise, para a unidade que cuida das bancas.
        path: 'acompanhamento/processos/:id/fases/:faseId/analises/:analiseId/indicacao',
        title: 'Pessoas da análise',
        canActivate: [permissaoGuard(PERMISSAO.selecao.bancasIndicar)],
        loadComponent: () =>
          import('./features/acompanhamento/bancas/indicacao/indicacao-da-banca.page').then(
            (m) => m.IndicacaoDaBancaPage,
          ),
        data: { breadcrumb: 'Pessoas da análise' },
      },
      {
        // Os recursos que nenhuma banca recebeu, para a unidade que cuida das bancas.
        path: 'acompanhamento/processos/:id/recursos-sem-banca',
        title: 'Recursos que aguardam banca',
        canActivate: [
          permissaoGuard(PERMISSAO.selecao.bancasIndicar),
          permissaoGuard(PERMISSAO.selecao.bancasConsultar),
        ],
        loadComponent: () =>
          import(
            './features/acompanhamento/bancas/recursos-sem-banca/recursos-sem-banca.page'
          ).then((m) => m.RecursosSemBancaPage),
        data: { breadcrumb: 'Recursos sem banca' },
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
        title: 'Notas do ENEM',
        canActivate: [capacidadeNaBancaGuard(podeEntrarNasNotasDoEnem)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/processo-seletivo/notas-do-enem/notas-do-enem.page').then(
            (m) => m.NotasDoEnemPage,
          ),
        data: { breadcrumb: 'Notas do ENEM' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/bancas/:bancaId/recursos/:julgamentoId',
        title: 'Julgamento do recurso',
        canDeactivate: [saidaComTextoNaoEnviadoGuard],
        canActivate: [
          permissaoGuard(PERMISSAO.selecao.recursosJulgar),
          capacidadeNaBancaDeRecursoGuard,
        ],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/julgamento-do-recurso/julgamento.page').then((m) => m.JulgamentoPage),
        data: { breadcrumb: 'Julgamento do recurso' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/bancas/:bancaId/recursos',
        title: 'Recursos',
        canActivate: [
          permissaoGuard(PERMISSAO.selecao.recursosJulgar),
          capacidadeNaBancaDeRecursoGuard,
        ],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/julgamento-do-recurso/recursos.page').then((m) => m.RecursosPage),
        data: { breadcrumb: 'Recursos' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/bancas/:bancaId/decisao-da-homologacao',
        title: 'Decisão das inscrições',
        canActivate: [capacidadeNaBancaGuard(podeDecidirAHomologacao)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/homologacao/decisao-das-inscricoes/decisao-das-inscricoes.page').then(
            (m) => m.DecisaoDasInscricoesPage,
          ),
        data: { breadcrumb: 'Decisão das inscrições' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/bancas/:bancaId/parecer-da-classificacao',
        title: 'Parecer da classificação',
        canActivate: [capacidadeNaBancaGuard(podeEmitirParecerDaClassificacao)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import(
            './features/classificacao/parecer-da-classificacao/parecer-da-classificacao.page'
          ).then((m) => m.ParecerDaClassificacaoPage),
        data: { breadcrumb: 'Parecer da classificação' },
      },
      {
        // Antes de `processo-seletivo`: quem consulta a classificação não precisa poder configurar
        // o processo.
        path: 'processo-seletivo/:id/classificacao',
        canActivate: [permissaoGuard(...PERMISSOES_DA_CLASSIFICACAO_DO_PROCESSO)],
        loadChildren: () =>
          import('./features/classificacao/classificacao.routes').then(
            (m) => m.CLASSIFICACAO_DO_PROCESSO_ROUTES,
          ),
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/analise-documental',
        title: 'Cadastros da banca',
        canActivate: [capacidadeNaBancaGuard(podeAnalisarDocumentos)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/analise-documental/analise-documental.page').then(
            (m) => m.AnaliseDocumentalPage,
          ),
        data: { breadcrumb: 'Cadastros da banca' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/analise-documental/:avaliacaoId',
        title: 'Cadastro para análise',
        canActivate: [capacidadeNaBancaGuard(podeAnalisarDocumentos)],
        canDeactivate: [saidaComTextoNaoEnviadoGuard],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/analise-documental/cadastro/cadastro-da-banca.page').then(
            (m) => m.CadastroDaBancaPage,
          ),
        data: { breadcrumb: 'Cadastro para análise' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/analise-documental/:avaliacaoId/pre-analises',
        title: 'Pré-análises da pessoa candidata',
        canActivate: [capacidadeNaBancaGuard(podeAnalisarDocumentos)],
        canDeactivate: [saidaComTextoNaoEnviadoGuard],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import(
            './features/analise-documental/devolucao-da-pre-analise/pre-analises-do-convocado.page'
          ).then((m) => m.PreAnalisesDoConvocadoPage),
        data: { breadcrumb: 'Pré-análises da pessoa candidata' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/analise-documental/reexames/:recursoId',
        title: 'Reexame de recurso',
        canActivate: [capacidadeNaBancaGuard(podeAnalisarDocumentos)],
        canDeactivate: [saidaComTextoNaoEnviadoGuard],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/analise-documental/reexame/reexame-do-recurso.page').then(
            (m) => m.ReexameDoRecursoPage,
          ),
        data: { breadcrumb: 'Reexame de recurso' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/pre-analise',
        title: 'Pré-análise dos documentos',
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
        title: 'Cadastro para pré-análise',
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
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/votacao',
        title: 'Cadastros da banca',
        canActivate: [capacidadeNaBancaGuard(podeVotarNaBanca)],
        runGuardsAndResolvers: 'paramsChange',
        providers: [{ provide: TRABALHO_DA_BANCA, useValue: VOTACAO_DA_BANCA }],
        loadComponent: () =>
          import('./features/analise-documental/analise-documental.page').then(
            (m) => m.AnaliseDocumentalPage,
          ),
        data: { breadcrumb: 'Cadastros da banca' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/votacao/:avaliacaoId',
        title: 'Cadastro para votação',
        canActivate: [capacidadeNaBancaGuard(podeVotarNaBanca)],
        canDeactivate: [saidaComTextoNaoEnviadoGuard],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/analise-documental/votacao/cadastro-da-votacao.page').then(
            (m) => m.CadastroDaVotacaoPage,
          ),
        data: { breadcrumb: 'Cadastro para votação' },
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/votacao/:avaliacaoId/pre-analises',
        title: 'Pré-análises da pessoa candidata',
        canActivate: [capacidadeNaBancaGuard(podeVotarNaBanca)],
        canDeactivate: [saidaComTextoNaoEnviadoGuard],
        runGuardsAndResolvers: 'paramsChange',
        providers: [{ provide: TRABALHO_DA_BANCA, useValue: VOTACAO_DA_BANCA }],
        loadComponent: () =>
          import(
            './features/analise-documental/devolucao-da-pre-analise/pre-analises-do-convocado.page'
          ).then((m) => m.PreAnalisesDoConvocadoPage),
        data: { breadcrumb: 'Pré-análises da pessoa candidata' },
      },
      {
        // Antes de `processo-seletivo`: quem integra a banca consulta os convocados sem poder
        // configurar o processo.
        path: 'processo-seletivo/:id/convocados-da-avaliacao-biopsicossocial',
        title: 'Convocados para a avaliação biopsicossocial',
        canActivate: [permissaoGuard(...PERMISSOES_DOS_CONVOCADOS_DA_BIOPSICOSSOCIAL)],
        loadComponent: () =>
          import(
            './features/convocados-da-avaliacao-biopsicossocial/convocados-da-avaliacao-biopsicossocial.page'
          ).then((m) => m.ConvocadosDaAvaliacaoBiopsicossocialPage),
        data: { breadcrumb: 'Convocados para a avaliação biopsicossocial' },
      },
      {
        // Antes de `processo-seletivo`: quem publica na fase não precisa poder configurar o
        // processo.
        path: 'processo-seletivo/:id/resultados-preliminares',
        canActivate: [permissaoGuard(...PERMISSOES_DO_RESULTADO_PRELIMINAR)],
        loadChildren: () =>
          import('./features/resultado-preliminar/resultado-preliminar.routes').then(
            (m) => m.RESULTADO_PRELIMINAR_ROUTES,
          ),
      },
      {
        path: 'processo-seletivo/:id/fases/:faseId/etapas/:etapaId/bancas/:bancaId/sessoes',
        title: 'Sessões da banca',
        canActivate: [capacidadeNaBancaGuard(podeAbrirSessoes)],
        runGuardsAndResolvers: 'paramsChange',
        loadComponent: () =>
          import('./features/sessoes-da-banca/sessoes-da-banca.page').then(
            (m) => m.SessoesDaBancaPage,
          ),
        data: { breadcrumb: 'Sessões da banca' },
      },
      {
        // Antes de `processo-seletivo` pelo mesmo motivo: quem publica pela unidade da fase não
        // configura o processo.
        path: 'processo-seletivo/:id/publicacoes/:produtoId/resultado',
        title: 'Resultado da classificação',
        canActivate: [permissaoGuard(PERMISSAO.selecao.documentosDaFasePublicar)],
        loadComponent: () =>
          import(
            './features/processo-seletivo/publicacoes/resultado-da-classificacao/resultado-da-classificacao.page'
          ).then((m) => m.ResultadoDaClassificacaoPage),
        data: { breadcrumb: 'Resultado da classificação' },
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
      // que já têm. `/inscricoes` e `/classificacao` não têm subrotas: o resto cai no coringa.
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
        pathMatch: 'full',
        canActivate: [redirecionaEntradaAntigaParaPainel],
        children: [],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
