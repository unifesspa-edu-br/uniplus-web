import { Routes } from '@angular/router';
import { acessoNegadoGuard, authGuard, permissaoGuard } from '@uniplus/shared-auth/guards';
import { PERMISSOES_DAS_TELAS, entradaPelaPermissao } from './acesso/permissoes-das-telas';

export const appRoutes: Routes = [
  {
    path: 'acesso-negado',
    title: 'Acesso negado',
    canActivate: [acessoNegadoGuard],
    loadComponent: () => import('./acesso/acesso-negado.page').then((m) => m.AcessoNegadoPage),
    data: { rotaDeVolta: '/acessos/pedidos/novo', rotuloDaRotaDeVolta: 'Pedir acesso' },
  },
  {
    path: '',
    loadComponent: () => import('./layout/layout').then((m) => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', canActivate: [entradaPelaPermissao], children: [] },
      {
        path: 'acessos',
        data: { breadcrumb: 'Acesso' },
        loadChildren: () =>
          import('./features/acessos/acessos.routes').then((m) => m.ACESSOS_ROUTES),
      },
      {
        path: 'unidades',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['unidades'])],
        data: { breadcrumb: 'Unidade' },
        loadChildren: () =>
          import('./features/unidades/unidades.routes').then((m) => m.UNIDADES_ROUTES),
      },
      {
        path: 'assinantes',
        title: 'Assinantes',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['assinantes'])],
        data: { breadcrumb: 'Assinante' },
        loadComponent: () =>
          import('./features/assinantes/assinantes.page').then((m) => m.AssinantesPage),
      },
      {
        path: 'instituicao',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['instituicao'])],
        data: { breadcrumb: 'Instituição' },
        loadChildren: () =>
          import('./features/instituicao/instituicao.routes').then((m) => m.INSTITUICAO_ROUTES),
      },
      {
        path: 'campi',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['campi'])],
        data: { breadcrumb: 'Campus' },
        loadChildren: () => import('./features/campi/campi.routes').then((m) => m.CAMPI_ROUTES),
      },
      {
        path: 'locais-oferta',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['locais-oferta'])],
        data: { breadcrumb: 'Local de oferta' },
        loadChildren: () =>
          import('./features/locais-oferta/locais-oferta.routes').then(
            (m) => m.LOCAIS_OFERTA_ROUTES,
          ),
      },
      {
        path: 'reserva-demografica',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['reserva-demografica'])],
        data: { breadcrumb: 'Reserva Demográfica' },
        loadChildren: () =>
          import('./features/reserva-demografica/reserva-demografica.routes').then(
            (m) => m.RESERVA_DEMOGRAFICA_ROUTES,
          ),
      },
      {
        path: 'pesos-por-area',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['pesos-por-area'])],
        data: { breadcrumb: 'Peso por Área' },
        loadChildren: () =>
          import('./features/pesos-enem/pesos-enem.routes').then((m) => m.PESOS_ENEM_ROUTES),
      },
      {
        path: 'cursos',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['cursos'])],
        data: { breadcrumb: 'Curso' },
        loadChildren: () => import('./features/cursos/cursos.routes').then((m) => m.CURSOS_ROUTES),
      },
      {
        // Antes de `ofertas-curso` e sem a permissão dela: a consulta das turmas é de quem entrou.
        path: 'ofertas-curso/:ofertaId/turmas',
        title: 'Turmas de ingresso',
        canActivate: [authGuard],
        data: { breadcrumb: 'Turmas de ingresso' },
        loadComponent: () =>
          import('./features/ofertas-curso/turmas-de-ingresso/turmas-de-ingresso.page').then(
            (m) => m.TurmasDeIngressoPage,
          ),
      },
      {
        path: 'ofertas-curso',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['ofertas-curso'])],
        data: { breadcrumb: 'Oferta de curso' },
        loadChildren: () =>
          import('./features/ofertas-curso/ofertas-curso.routes').then(
            (m) => m.OFERTAS_CURSO_ROUTES,
          ),
      },
      {
        path: 'modalidades',
        data: { breadcrumb: 'Modalidade' },
        loadChildren: () =>
          import('./features/modalidades/modalidades.routes').then((m) => m.MODALIDADES_ROUTES),
      },
      {
        path: 'tipos-de-fase',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['tipos-de-fase'])],
        data: { breadcrumb: 'Tipo de fase' },
        loadChildren: () =>
          import('./features/tipos-de-fase/tipos-de-fase.routes').then(
            (m) => m.TIPOS_DE_FASE_ROUTES,
          ),
      },
      {
        path: 'precedencias-fase',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['precedencias-fase'])],
        data: { breadcrumb: 'Precedência de Fase' },
        loadChildren: () =>
          import('./features/precedencias-fase/precedencias-fase.routes').then(
            (m) => m.PRECEDENCIAS_FASE_ROUTES,
          ),
      },
      {
        path: 'tipos-banca',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['tipos-banca'])],
        data: { breadcrumb: 'Tipo de Banca' },
        loadChildren: () =>
          import('./features/tipos-banca/tipos-banca.routes').then((m) => m.TIPOS_BANCA_ROUTES),
      },
      {
        path: 'motivos-de-decisao',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['motivos-de-decisao'])],
        data: { breadcrumb: 'Motivos de Decisão' },
        loadChildren: () =>
          import('./features/motivos-de-decisao/motivos-de-decisao.routes').then(
            (m) => m.MOTIVOS_DE_DECISAO_ROUTES,
          ),
      },
      {
        path: 'tipos-etapa',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['tipos-etapa'])],
        data: { breadcrumb: 'Tipo de Etapa' },
        loadChildren: () =>
          import('./features/tipos-etapa/tipos-etapa.routes').then((m) => m.TIPOS_ETAPA_ROUTES),
      },
      {
        path: 'tipos-processo',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['tipos-processo'])],
        data: { breadcrumb: 'Tipo de Processo' },
        loadChildren: () =>
          import('./features/tipos-processo/tipos-processo.routes').then(
            (m) => m.TIPOS_PROCESSO_ROUTES,
          ),
      },
      {
        path: 'tipos-ato',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['tipos-ato'])],
        data: { breadcrumb: 'Tipo de Ato' },
        loadChildren: () =>
          import('./features/tipos-ato/tipos-ato.routes').then((m) => m.TIPOS_ATO_ROUTES),
      },
      {
        path: 'dados-candidato',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['dados-candidato'])],
        data: { breadcrumb: 'Dado do Candidato' },
        loadChildren: () =>
          import('./features/dados-candidato/dados-candidato.routes').then(
            (m) => m.DADOS_CANDIDATO_ROUTES,
          ),
      },
      {
        path: 'modelos-formulario',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['modelos-formulario'])],
        data: { breadcrumb: 'Modelo de Formulário' },
        loadChildren: () =>
          import('./features/modelos-formulario/modelos-formulario.routes').then(
            (m) => m.MODELOS_FORMULARIO_ROUTES,
          ),
      },
      {
        path: 'listas-de-conferencia',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['listas-de-conferencia'])],
        data: { breadcrumb: 'Lista de Conferência' },
        loadChildren: () =>
          import('./features/listas-de-conferencia/listas-de-conferencia.routes').then(
            (m) => m.LISTAS_DE_CONFERENCIA_ROUTES,
          ),
      },
      {
        path: 'simulador-de-formulario',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['simulador-de-formulario'])],
        data: { breadcrumb: 'Simulador de Formulário' },
        loadChildren: () =>
          import('./features/simulador-de-formulario/simulador-de-formulario.routes').then(
            (m) => m.SIMULADOR_DE_FORMULARIO_ROUTES,
          ),
      },
      {
        path: 'protecao-do-catalogo',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['protecao-do-catalogo'])],
        data: { breadcrumb: 'Proteção de dados dos tipos de documento e dos dados do candidato' },
        loadChildren: () =>
          import('./features/protecao-do-catalogo/protecao-do-catalogo.routes').then(
            (m) => m.PROTECAO_DO_CATALOGO_ROUTES,
          ),
      },
      {
        path: 'modelos-documento',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['modelos-documento'])],
        data: { breadcrumb: 'Modelo de documento' },
        loadChildren: () =>
          import('./features/modelos-documento/modelos-documento.routes').then(
            (m) => m.MODELOS_DOCUMENTO_ROUTES,
          ),
      },
      {
        path: 'tipos-documento',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['tipos-documento'])],
        data: { breadcrumb: 'Tipo de Documento' },
        loadChildren: () =>
          import('./features/tipos-documento/tipos-documento.routes').then(
            (m) => m.TIPOS_DOCUMENTO_ROUTES,
          ),
      },
      {
        path: 'bases-legais-fada',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['bases-legais-fada'])],
        data: { breadcrumb: 'Base legal do Fator de Atenuação das Desigualdades de Acesso' },
        loadChildren: () =>
          import('./features/bases-legais-fada/base-legal-do-fada.routes').then(
            (m) => m.BASE_LEGAL_DO_FADA_ROUTES,
          ),
      },
      {
        path: 'condicoes-atendimento',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['condicoes-atendimento'])],
        data: { breadcrumb: 'Condições de Atendimento' },
        loadChildren: () =>
          import('./features/condicoes-atendimento/condicoes-atendimento.routes').then(
            (m) => m.CONDICOES_ATENDIMENTO,
          ),
      },
      {
        path: 'recursos-acessibilidade',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['recursos-acessibilidade'])],
        data: { breadcrumb: 'Recursos de Acessibilidade' },
        loadChildren: () =>
          import('./features/recursos-acessibilidade/recurso-acessibilidade.routes').then(
            (m) => m.RECURSOS_ACESSIBILIDADE,
          ),
      },
      {
        path: 'tipos-deficiencia',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['tipos-deficiencia'])],
        data: { breadcrumb: 'Tipos de Deficiência' },
        loadChildren: () =>
          import('./features/tipos-deficiencia/tipos-deficiencia.route').then(
            (m) => m.TIPOS_DEFICIENCIA_ROUTES,
          ),
      },
      {
        path: 'termos-consentimento',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['termos-consentimento'])],
        data: { breadcrumb: 'Termos de Consentimento' },
        loadChildren: () =>
          import('./features/termos-consentimento/termos-consentimento.routes').then(
            (m) => m.TERMOS_CONSENTIMENTO_ROUTES,
          ),
      },
      {
        path: 'calendario-dias-uteis',
        canActivate: [permissaoGuard(...PERMISSOES_DAS_TELAS['calendario-dias-uteis'])],
        data: { breadcrumb: 'Calendário Dias Úteis' },
        loadChildren: () =>
          import('./features/calendario-dias-uteis/calendario-dias-uteis.routes').then(
            (m) => m.CALENDARIO_DIAS_UTEIS_ROUTES,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
