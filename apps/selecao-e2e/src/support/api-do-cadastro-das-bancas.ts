import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import {
  analiseComBancas,
  bancaCadastrada,
  responderAnalisesDaFase,
} from '../fixtures/analises-com-bancas';
import { ID_DO_PROCESSO_COMPLETO } from '../fixtures/processo-publicado-completo';
import { simularAnalisesDoProcesso, type AnaliseSimulada } from './api-das-analises-do-processo';
import { CORS, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import { ID_DA_BANCA_DECLARADA, processoComUmaBancaNaFase } from './api-do-modo-de-distribuicao';
import { isolarDaApi } from './isolar-da-api';
import { responder } from './responder';

const PERMISSOES = [
  'selecao:processos:acompanhar',
  'selecao:bancas:consultar',
  'selecao:bancas:designar',
];

const CABECALHOS = {
  ...CORS,
  'access-control-allow-headers': 'authorization, accept, content-type, if-match, idempotency-key',
  'access-control-expose-headers': 'etag',
};

/** Uma gravação recebida pelo servidor simulado. */
export interface Gravacao {
  readonly metodo: string;
  /** O fim do caminho, depois de `/bancas/`. */
  readonly destino: string;
  readonly corpo: unknown;
}

export interface ServidorDoCadastro {
  readonly gravacoes: Gravacao[];
}

/** Uma banca com um período depois do fim do cronograma, como fica após uma retificação. */
const BANCA_DA_MANHA = {
  ...bancaCadastrada(ID_DA_BANCA_DECLARADA),
  nome: 'Banca da manhã',
  periodosDeTrabalho: [
    { numeroDaChamada: 1, iniciaEm: '2027-02-10T12:00:00Z', terminaEm: '2027-02-10T16:00:00Z' },
  ],
};

/** A única lista ativa do cadastro. */
export const LISTA_ATIVA = {
  id: '01a0d640-0000-7000-8000-00000000c001',
  codigo: 'HETERO',
  nome: 'Conferência da heteroidentificação',
  itens: [{ chave: 'fotografia', texto: 'A fotografia permite identificar a pessoa' }],
};

const ANALISE = analiseComBancas(ID_DA_BANCA_DECLARADA, {
  avisoDaListaDeConferencia: 'Análise sem lista de conferência',
  rotulo: 'Banca de heteroidentificação',
  temEntrevista: true,
  faltaSegundaBanca: true,
  inicioDoPeriodo: '2027-01-25T11:00:00Z',
  fimDoPeriodo: '2027-01-29T21:00:00Z',
  bancas: [BANCA_DA_MANHA],
});

const ANALISE_DO_PROCESSO: AnaliseSimulada = {
  organizadaEmChamadas: true,
  bancaDeclaradaId: ID_DA_BANCA_DECLARADA,
  rotulo: ANALISE.rotulo,
  modalidades: ANALISE.modalidades,
  bancas: [{ bancaId: ID_DA_BANCA_DECLARADA, numero: 1 }],
};

async function gravar(route: Route, servidor: ServidorDoCadastro): Promise<void> {
  const pedido = route.request();
  const metodo = pedido.method();
  if (metodo === 'OPTIONS') return route.fulfill({ ...SEM_CONTEUDO, headers: CABECALHOS });
  const destino = new URL(pedido.url()).pathname.split('/bancas/')[1];
  servidor.gravacoes.push({ metodo, destino, corpo: pedido.postDataJSON() });
  if (destino.endsWith('/bancas-cadastradas')) return criada(route);
  await route.fulfill({ status: 204, headers: CABECALHOS });
}

async function criada(route: Route): Promise<void> {
  const body = JSON.stringify({ bancaId: '01a0d640-0000-7000-8000-00000000ba02' });
  await route.fulfill({ status: 201, headers: CABECALHOS, contentType: 'application/json', body });
}

async function mockar(page: Page, servidor: ServidorDoCadastro): Promise<void> {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, PERMISSOES);
  const processo = `/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}`;
  // A conta cuida das bancas sem configurar o processo: o cronograma e as etapas vêm vazios.
  const semConfiguracao = { ...processoComUmaBancaNaFase(), cronogramaFases: [], etapas: [] };
  await responder(page, new RegExp(`${processo}$`), semConfiguracao, CABECALHOS);
  await simularAnalisesDoProcesso(page, () => ANALISE_DO_PROCESSO, CABECALHOS);
  await responderAnalisesDaFase(page, () => [ANALISE], CABECALHOS);
  await responder(page, /\/admin\/listas-de-conferencia\?/, [LISTA_ATIVA], CABECALHOS);
  await responder(page, /\/portarias$/, [], CABECALHOS);
  await page.route(/\/fases\/[^/]+\/bancas\/[^?]+$/, (route) => gravar(route, servidor));
}

export const painelDasBancas = (page: Page): Locator => page.locator('sel-analise-das-bancas');
export const janela = (page: Page, titulo: RegExp): Locator =>
  page.getByRole('dialog', { name: titulo });
export const botaoDoPainel = (page: Page, nome: RegExp): Locator =>
  painelDasBancas(page).getByRole('button', { name: nome });

export async function abrirOCadastro(page: Page): Promise<ServidorDoCadastro> {
  const servidor: ServidorDoCadastro = { gravacoes: [] };
  await mockar(page, servidor);
  await page.goto(`/acompanhamento/processos/${ID_DO_PROCESSO_COMPLETO}?aba=bancas`);
  await expect(painelDasBancas(page)).toContainText('Banca da manhã');
  return servidor;
}
