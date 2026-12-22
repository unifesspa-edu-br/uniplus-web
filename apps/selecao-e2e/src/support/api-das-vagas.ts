import { expect, type Page, type Route, type TestInfo } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import {
  CURSOS_DA_MEDICINA,
  MODALIDADES_DA_MEDICINA,
  OFERTAS_DA_MEDICINA,
  REFERENCIAS_DEMOGRAFICAS_DA_MEDICINA,
} from '../fixtures/medicina/catalogos-da-medicina';
import { PROCESSO_DA_MEDICINA } from '../fixtures/vagas-da-medicina';
import { PERMISSOES_DO_LEANDRO } from './permissoes';
import { irAoPasso } from './navega-passo';
import {
  mockarRegrasDoCatalogoDasVagas,
  ORDEM,
  QUADRO,
  REGRA_OCUPACAO,
  REGRA_MOMENTO,
  REGRA_QUADRO,
} from './regras-do-catalogo-das-vagas';
import { responder, responderCom } from './responder';
import { instalarPreferencia, temaDoProject } from './tema';

export type Status = 'rascunho' | 'publicado';
export type Catalogos = 'ok' | 'falha';

export interface OpcoesDoPassoDeVagas {
  readonly status?: Status;
  readonly catalogos?: Catalogos;
  readonly semRegraDoMomento?: boolean;
  /** O processo ainda não tem o preenchimento das vagas gravado. */
  readonly semPreenchimento?: boolean;
  /** O que o servidor devolve ao simular o quadro: uma distribuição calculada por oferta. */
  readonly simulacao?: readonly unknown[];
  readonly recusaDoPreenchimento?: readonly { field: string; code: string; message: string }[];
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
};

const ROTA_DE_SIMULACAO = '/distribuicao-vagas/simulacao';

const PREENCHIMENTO = {
  regraDeOcupacao: { codigo: REGRA_OCUPACAO, versao: '1' },
  regraDoQuadroDeRemanejamento: { codigo: REGRA_QUADRO, versao: '1' },
  regraDoMomentoDoRemanejamento: { codigo: REGRA_MOMENTO, versao: '1' },
  ordemDeOcupacao: ORDEM,
  quadroDeRemanejamento: QUADRO,
};

const CATALOGOS_DE_CONFIGURACAO: readonly (readonly [RegExp, readonly unknown[]])[] = [
  [/\/api\/configuracao\/ofertas-curso(\?.*)?$/, OFERTAS_DA_MEDICINA],
  [/\/api\/configuracao\/cursos(\?.*)?$/, CURSOS_DA_MEDICINA],
  [/\/api\/configuracao\/modalidades(\?.*)?$/, MODALIDADES_DA_MEDICINA],
  [
    /\/api\/configuracao\/referencias-reserva-demografica(\?.*)?$/,
    REFERENCIAS_DEMOGRAFICAS_DA_MEDICINA,
  ],
];

/**
 * Abre o passo Vagas do processo da Medicina 2027. O login usa o Keycloak local preparado;
 * o processo, os catálogos e a simulação são servidos por rota, e toda outra consulta responde
 * vazia.
 */
export async function abrirVagas(
  page: Page,
  testInfo: TestInfo,
  opcoes: OpcoesDoPassoDeVagas = {},
): Promise<void> {
  const { catalogos = 'ok' } = opcoes;
  await mockarApi(page, opcoes);
  await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  await page.goto(`/processo-seletivo/${PROCESSO_DA_MEDICINA.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await irAoPasso(page, 'Vagas', testInfo);
  await esperarOPasso(page, catalogos);
}

async function esperarOPasso(page: Page, catalogos: Catalogos): Promise<void> {
  if (catalogos === 'falha') {
    await expect(page.getByRole('heading', { name: 'Padrão desta distribuição' })).toBeVisible();
    return;
  }
  await expect(page.getByRole('heading', { name: 'Padrão desta distribuição' })).toBeVisible();
}

/** O que a gravação aceita do preenchimento muda na leitura seguinte do processo. */
type ProcessoNoServidor = { -readonly [K in keyof OpcoesDoPassoDeVagas]: OpcoesDoPassoDeVagas[K] };

/** A rota genérica vai primeiro: o Playwright consulta as rotas da mais recente para a mais antiga. */
async function mockarApi(page: Page, opcoes: OpcoesDoPassoDeVagas): Promise<void> {
  await responder(page, /\/api\//, [], CORS_HEADERS);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  for (const [rota, corpo] of CATALOGOS_DE_CONFIGURACAO) {
    await responder(page, rota, corpo, CORS_HEADERS);
  }
  await mockarRegrasDoCatalogoDasVagas(page);
  if (opcoes.catalogos === 'falha') await falharCatalogos(page);
  await mockarProcesso(page, opcoes);
}

async function mockarProcesso(page: Page, opcoes: OpcoesDoPassoDeVagas): Promise<void> {
  const processo = new RegExp(`/api/selecao/processos-seletivos/${PROCESSO_DA_MEDICINA.id}`);
  const noServidor: ProcessoNoServidor = { ...opcoes };
  await page.route(processo, (route) => aoProcesso(route, noServidor));
}

async function aoProcesso(route: Route, opcoes: ProcessoNoServidor): Promise<void> {
  const requisicao = route.request();
  if (requisicao.method() === 'OPTIONS') {
    return route.fulfill({ status: 204, headers: CORS_HEADERS });
  }
  if (requisicao.method() === 'PUT') return responderGravacao(route, opcoes);
  const corpo = corpoDoProcesso(requisicao.method(), new URL(requisicao.url()).pathname, opcoes);
  if (corpo === undefined) {
    await route.fulfill({ status: 404, headers: CORS_HEADERS });
    return;
  }
  await responderCom(route, corpo, CORS_HEADERS);
}

async function responderGravacao(route: Route, noServidor: ProcessoNoServidor): Promise<void> {
  const errors = noServidor.recusaDoPreenchimento;
  const caminho = new URL(route.request().url()).pathname;
  if (!rotaDeGravacao(caminho)) {
    await route.fulfill({ status: 404, headers: CORS_HEADERS });
    return;
  }
  const doPreenchimento = caminho.endsWith('/preenchimento-das-vagas');
  if (doPreenchimento && !errors) guardarPreenchimento(route, noServidor);
  if (!doPreenchimento || !errors) {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return;
  }
  await route.fulfill({ status: 422, headers: CORS_HEADERS, ...problemaDoPreenchimento(errors) });
}

function guardarPreenchimento(route: Route, noServidor: ProcessoNoServidor): void {
  const corpo = route.request().postDataJSON();
  noServidor.semPreenchimento = false;
  noServidor.semRegraDoMomento = !corpo.regraDoMomentoDoRemanejamento;
}

function rotaDeGravacao(caminho: string): boolean {
  return ['/distribuicao-vagas', '/opcoes-de-curso', '/preenchimento-das-vagas'].some((fim) =>
    caminho.endsWith(fim),
  );
}

function problemaDoPreenchimento(
  errors: NonNullable<OpcoesDoPassoDeVagas['recusaDoPreenchimento']>,
) {
  return {
    contentType: 'application/problem+json',
    body: JSON.stringify({
      type: 'about:blank',
      title: 'Recusado.',
      status: 422,
      code: 'uniplus.validacao',
      errors,
    }),
  };
}

function corpoDoProcesso(metodo: string, caminho: string, opcoes: OpcoesDoPassoDeVagas): unknown {
  const { status = 'publicado', simulacao = [] } = opcoes;
  if (caminho.endsWith(PROCESSO_DA_MEDICINA.id))
    return processoDaMedicinaComSituacao(status, opcoes);
  if (caminho.endsWith('/documentos-a-publicar')) return [];
  if (metodo === 'POST' && caminho.endsWith(ROTA_DE_SIMULACAO)) return simulacao;
  return undefined;
}

function preenchimentoNoServidor({ semPreenchimento, semRegraDoMomento }: OpcoesDoPassoDeVagas) {
  if (semPreenchimento) return null;
  if (!semRegraDoMomento) return PREENCHIMENTO;
  return { ...PREENCHIMENTO, regraDoMomentoDoRemanejamento: null };
}

function processoDaMedicinaComSituacao(status: string, opcoes: OpcoesDoPassoDeVagas) {
  return {
    ...PROCESSO_DA_MEDICINA,
    preenchimentoDasVagas: preenchimentoNoServidor(opcoes),
    situacao: {
      codigo: status.toUpperCase(),
      rotulo: status === 'rascunho' ? 'Rascunho' : 'Publicado',
    },
  };
}

const CATALOGOS_EM_FALHA =
  /\/api\/(configuracao\/(ofertas-curso|cursos|modalidades|referencias-reserva-demografica)|selecao\/regras-catalogo)(\/.*|\?.*)?$/;

async function recusarCatalogo(route: Route): Promise<void> {
  const falha = { status: 503, contentType: 'application/json', body: '{}' };
  const preflight = route.request().method() === 'OPTIONS';
  await route.fulfill({ ...(preflight ? { status: 204 } : falha), headers: CORS_HEADERS });
}

/** Registrada depois das rotas dos catálogos, porque o Playwright consulta da mais recente. */
async function falharCatalogos(page: Page): Promise<void> {
  await page.route(CATALOGOS_EM_FALHA, recusarCatalogo);
}
