import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type { AnaliseComBancasDto } from '@uniplus/shared-data/selecao';
import {
  analiseComBancas,
  bancaCadastrada,
  responderAnalisesDaFase,
} from '../fixtures/analises-com-bancas';
import { bancaDaFaseDoServidor, comBancasNaFase } from '../fixtures/cronograma-do-servidor';
import {
  ID_DO_PROCESSO_COMPLETO,
  PROCESSO_PUBLICADO_COMPLETO,
} from '../fixtures/processo-publicado-completo';
import { ID_DO_TIPO_ANALISE_DOCUMENTAL, tipoDoCatalogo } from '../fixtures/tipos-de-banca';
import { situacaoDoProcesso } from '../fixtures/valor-do-enum';
import { simularAnalisesDoProcesso, type AnaliseSimulada } from './api-das-analises-do-processo';
import { CORS, SEM_CONTEUDO, problema } from './api-da-unidade-da-fase';
import { isolarDaApi } from './isolar-da-api';
import { responder } from './responder';

export const ID_DA_BANCA_DECLARADA = '01a0d640-0000-7000-8000-00000000ba01';
const PERMISSOES = [
  'selecao:processos:acompanhar',
  'selecao:bancas:consultar',
  'selecao:bancas:designar',
];

/** O navegador só lê o `ETag` e manda o `If-Match` se o servidor simulado os declarar. */
const CABECALHOS = {
  ...CORS,
  'access-control-allow-headers': 'authorization, accept, content-type, if-match',
  'access-control-expose-headers': 'etag',
};

type Modo = 'AUTOMATICA' | 'MANUAL';

const ROTULOS: Readonly<Record<Modo, string>> = { AUTOMATICA: 'Automático', MANUAL: 'Manual' };

export interface ServidorDoModo {
  modo: Modo;
  definida: boolean;
  revisao: number;
  /** As revisões recebidas em `If-Match`, na ordem das gravações. */
  readonly revisoesRecebidas: string[];
}

export function servidorDoModo(definida = false): ServidorDoModo {
  return { modo: 'MANUAL', definida, revisao: definida ? 1 : 0, revisoesRecebidas: [] };
}

function comRotulo(codigo: Modo) {
  return { codigo, rotulo: ROTULOS[codigo] };
}

export const AVISO_SEM_MODO =
  'A unidade ainda não definiu o modo de distribuição das pessoas entre as bancas desta análise. Enquanto não definir, vale o modo manual: a unidade indica a banca de cada pessoa.';

function emVigor(servidor: ServidorDoModo) {
  const { definida, modo } = servidor;
  return { forma: comRotulo(modo), definida, aviso: definida ? null : AVISO_SEM_MODO };
}

const HETEROIDENTIFICACAO = {
  codigo: 'BANCA_HETEROIDENTIFICACAO' as AnaliseComBancasDto['tipo']['codigo'],
  rotulo: 'Heteroidentificação',
};

/** A banca cadastrada pela unidade: só a consulta por fase a traz. */
const ID_DA_SEGUNDA_BANCA = '01a0d640-0000-7000-8000-00000000ba02';

const ANALISE_DO_PROCESSO: AnaliseSimulada = {
  organizadaEmChamadas: true,
  bancaDeclaradaId: ID_DA_BANCA_DECLARADA,
  rotulo: 'Banca de heteroidentificação',
  modalidades: ['LB_PPI', 'LI_PPI'],
  bancas: [{ bancaId: ID_DA_BANCA_DECLARADA, numero: 1 }],
};

function analisesDaFase(servidor: ServidorDoModo) {
  const analise = analiseComBancas(ID_DA_BANCA_DECLARADA, {
    rotulo: 'Banca de heteroidentificação',
    tipo: HETEROIDENTIFICACAO,
    modalidades: ['LB_PPI', 'LI_PPI'],
    bancas: [bancaCadastrada(ID_DA_BANCA_DECLARADA), bancaCadastrada(ID_DA_SEGUNDA_BANCA, 2)],
    formaDeEncaminhamento: {
      ...emVigor(servidor),
      etag: `"${servidor.revisao}"`,
    } as AnaliseComBancasDto['formaDeEncaminhamento'],
  });
  return [analise];
}

function comHistorico(servidor: ServidorDoModo) {
  const mudanca = {
    numero: servidor.revisao,
    formaAnterior: null,
    forma: comRotulo(servidor.modo),
    definidaEm: '2027-01-10T14:00:00Z',
    definidaPorNome: 'Fernanda Teste',
  };
  return { ...emVigor(servidor), mudancas: servidor.definida ? [mudanca] : [] };
}

async function responderModo(route: Route, servidor: ServidorDoModo): Promise<void> {
  const headers = { ...CABECALHOS, etag: `"${servidor.revisao}"` };
  const body = JSON.stringify(comHistorico(servidor));
  await route.fulfill({ status: 200, headers, contentType: 'application/json', body });
}

async function recusarRevisao(route: Route): Promise<void> {
  const codigo = 'uniplus.selecao.forma_de_encaminhamento.desatualizada';
  const body = JSON.stringify(problema(412, codigo, 'O modo foi alterado'));
  const contentType = 'application/problem+json';
  await route.fulfill({ status: 412, headers: CABECALHOS, contentType, body });
}

async function gravar(route: Route, servidor: ServidorDoModo): Promise<void> {
  const revisao = route.request().headers()['if-match'] ?? '';
  servidor.revisoesRecebidas.push(revisao);
  if (revisao !== `"${servidor.revisao}"`) {
    return recusarRevisao(route);
  }
  servidor.modo = route.request().postDataJSON().formaDeEncaminhamento as Modo;
  servidor.definida = true;
  servidor.revisao += 1;
  await responderModo(route, servidor);
}

async function atenderOModo(route: Route, servidor: ServidorDoModo): Promise<void> {
  const metodo = route.request().method();
  if (metodo === 'OPTIONS') return route.fulfill({ ...SEM_CONTEUDO, headers: CABECALHOS });
  return metodo === 'PUT' ? gravar(route, servidor) : responderModo(route, servidor);
}

/** O processo publicado com uma banca declarada na primeira fase, organizada em chamadas. */
export function processoComUmaBancaNaFase() {
  const [fase] = PROCESSO_PUBLICADO_COMPLETO.cronogramaFases;
  const banca = bancaDaFaseDoServidor(tipoDoCatalogo(ID_DO_TIPO_ANALISE_DOCUMENTAL), {
    id: ID_DA_BANCA_DECLARADA,
  });
  const emChamadas = { ...fase.tipoFase, organizadaEmChamadas: true };
  return {
    ...PROCESSO_PUBLICADO_COMPLETO,
    situacao: situacaoDoProcesso('publicado'),
    cronogramaFases: [{ ...comBancasNaFase(fase, [banca]), tipoFase: emChamadas }],
    etapas: [],
  };
}

async function mockar(page: Page, servidor: ServidorDoModo, permissoes: string[]): Promise<void> {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, [...PERMISSOES, ...permissoes]);
  const rotaDoProcesso = `/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}`;
  await responder(page, new RegExp(`${rotaDoProcesso}$`), processoComUmaBancaNaFase(), CABECALHOS);
  await simularAnalisesDoProcesso(page, () => ANALISE_DO_PROCESSO, CABECALHOS);
  await responderAnalisesDaFase(page, () => analisesDaFase(servidor), CABECALHOS);
  await responder(page, /\/portarias$/, [], CABECALHOS);
  await page.route(/\/forma-de-encaminhamento$/, (route) => atenderOModo(route, servidor));
}

export const painelDoModo = (page: Page): Locator => page.locator('sel-distribuicao-entre-bancas');
export const janelaDoModo = (page: Page): Locator =>
  page.getByRole('dialog', { name: /^Banca de cada pessoa —/ });
export const botaoDoModo = (page: Page): Locator =>
  painelDoModo(page).getByRole('button', { name: /^(Definir|Mudar) o modo/ });

export async function abrirADistribuicao(
  page: Page,
  servidor: ServidorDoModo,
  opcoes: { permissoes?: string[]; preparar?: () => Promise<void> } = {},
): Promise<void> {
  await mockar(page, servidor, opcoes.permissoes ?? []);
  await opcoes.preparar?.();
  await page.goto(`/acompanhamento/processos/${ID_DO_PROCESSO_COMPLETO}?aba=bancas`);
  await expect(botaoDoModo(page)).toBeVisible();
}
