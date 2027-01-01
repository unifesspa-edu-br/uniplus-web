import { rascunhos } from '../fixtures/publicacao-do-rascunho';
import type { Page, Route } from '@playwright/test';
import { DOCUMENTO_CONFIRMADO_DO_EDITAL, PROCESSO_ID } from '../fixtures/processo-da-revisao';
import {
  CORS_HEADERS,
  corpoDaConformidade,
  corpoDaConformidadeLegal,
  prepararARevisao,
} from './api-da-revisao';
import { responderCatalogos, responderCom } from './responder';

export const NOME = 'Seleção de exemplo';
const UNIDADE_ID = '01960000-0000-7000-0000-000000000906';
const UNIDADE = { id: UNIDADE_ID, sigla: 'EX', nome: 'Unidade de exemplo' };
const CABECALHOS = {
  ...CORS_HEADERS,
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'ETag, X-Revisao-Do-Rascunho, Link',
  ETag: '"1"',
  'X-Revisao-Do-Rascunho': '1',
};
const CAUSAS = [
  { field: '/primeiro', code: 'UM', message: 'Primeira causa' },
  { field: '/segundo', code: 'DOIS', message: 'Segunda causa' },
];
const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { nome: NOME },
};

const pendencia = {
  codigo: 'recusa:/identificacao/nome',
  dimensao: 'identificacao',
  mensagem: 'Confira o nome',
  ok: false,
};
const resumo = [
  {
    id: PROCESSO_ID,
    nome: NOME,
    revisao: 1,
    unidadeAdministradoraOrigemId: UNIDADE_ID,
    atualizadoEm: '2027-01-01T12:00:00Z',
  },
];
const recusa = {
  type: 'https://exemplo.test/recusa',
  title: 'Documento recusado',
  status: 422,
  code: 'uniplus.selecao.documento_da_configuracao.recusado',
  errors: CAUSAS,
};

const respostas: Record<string, unknown> = {
  '/conformidade-legal': corpoDaConformidadeLegal([]),
  [`/rascunhos-de-processos-seletivos/${PROCESSO_ID}`]: documento,
  '/rascunhos-de-processos-seletivos': resumo,
};

function conteudo(caminho: string, pendencias: boolean): unknown {
  if (caminho.endsWith('/conformidade')) {
    return corpoDaConformidade(pendencias ? [pendencia] : [], []);
  }
  return Object.entries(respostas).find(([final]) => caminho.endsWith(final))?.[1];
}

/** Segura a resposta da leitura com falha; o teste arma uma espera por tentativa e a libera. */
export type SeguravelDaLeitura = {
  /** Promessa que o route espera antes de responder; `null` não segura nada. */
  espera: Promise<void> | null;
  /** Resolve a espera armada, liberando a resposta. */
  liberar: () => void;
};

type OpcoesDePreparacao = {
  statusPublicacao?: number;
  importar?: boolean;
  segurarPublicacao?: Promise<void>;
  /** A leitura do rascunho devolve 500, para o cenário da nova tentativa. */
  falhaNaLeitura?: boolean;
  /** Segura cada resposta da leitura com falha até o teste liberar. */
  seguravelDaLeitura?: SeguravelDaLeitura;
};
type OpcoesDaApi = OpcoesDePreparacao & {
  pendencias: boolean;
  statusPublicacao: number;
  importar: boolean;
  falhaNaLeitura: boolean;
};

async function responderEnvio(route: Route, corpo: unknown, status: number): Promise<void> {
  await route.fulfill({
    status,
    headers: CABECALHOS,
    contentType: status === 201 ? 'application/json' : 'application/problem+json',
    body: JSON.stringify(corpo),
  });
}

async function atenderEnvio(route: Route, opcoes: OpcoesDaApi): Promise<void> {
  const caminho = new URL(route.request().url()).pathname;
  const importacao = caminho === rascunhos;
  const publicacao = caminho === `${rascunhos}/${PROCESSO_ID}/publicacao`;
  const cadastro = caminho === `${rascunhos}/${PROCESSO_ID}/cadastro`;
  if (cadastro) return responderEnvio(route, recusa, 422);
  if (!importacao && !publicacao) return route.abort('connectionrefused');
  if (opcoes.importar && importacao) {
    return responderEnvio(route, { id: PROCESSO_ID, revisao: 1, diagnosticos: CAUSAS }, 201);
  }
  if (publicacao) await opcoes.segurarPublicacao;
  const status = publicacao ? opcoes.statusPublicacao : 422;
  const corpo = status === 503 ? { title: 'Serviço indisponível', status } : recusa;
  return responderEnvio(route, corpo, status);
}

async function atender(route: Route, opcoes: OpcoesDaApi): Promise<void> {
  const pedido = route.request();
  if (pedido.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CABECALHOS });
  if (pedido.method() === 'POST') return atenderEnvio(route, opcoes);
  if (pedido.method() !== 'GET') return route.abort('connectionrefused');
  const caminho = new URL(pedido.url()).pathname;
  if (opcoes.falhaNaLeitura && caminho === `${rascunhos}/${PROCESSO_ID}`) {
    await opcoes.seguravelDaLeitura?.espera;
    return responderErroInterno(route);
  }
  const corpo = conteudo(caminho, opcoes.pendencias);
  if (corpo === undefined) return route.abort('connectionrefused');
  return responderCom(route, corpo, CABECALHOS);
}

/** Um 500 em problem+json, para a tela oferecer a nova tentativa. */
async function responderErroInterno(route: Route): Promise<void> {
  await route.fulfill({
    status: 500,
    headers: CABECALHOS,
    contentType: 'application/problem+json',
    body: JSON.stringify({ type: 'about:blank', title: 'Erro interno', status: 500 }),
  });
}

/** Cria um seguravel da leitura sem espera armada. */
export function novoSeguravelDaLeitura(): SeguravelDaLeitura {
  return { espera: null, liberar: () => undefined };
}

/** Arma uma espera nova na leitura com falha; o teste chama antes de cada tentativa. */
export function segurarLeitura(seguravel: SeguravelDaLeitura): void {
  seguravel.espera = new Promise<void>((resolver) => {
    seguravel.liberar = resolver;
  });
}

function configurarApi(pendencias: boolean, opcoes: OpcoesDePreparacao): OpcoesDaApi {
  return {
    pendencias,
    segurarPublicacao: opcoes.segurarPublicacao,
    statusPublicacao: opcoes.statusPublicacao ?? 422,
    importar: opcoes.importar ?? false,
    falhaNaLeitura: opcoes.falhaNaLeitura ?? false,
    seguravelDaLeitura: opcoes.seguravelDaLeitura,
  };
}

const ROTA_DO_RASCUNHO = new RegExp(
  `${rascunhos}(?:/${PROCESSO_ID}(?:/(?:conformidade|conformidade-legal|publicacao|cadastro))?)?(?:\\?.*)?$`,
);

export async function prepararRascunho(
  page: Page,
  projeto: string,
  pendencias = false,
  opcoes: OpcoesDePreparacao = {},
): Promise<void> {
  await prepararARevisao(page, projeto);
  const configuracao = configurarApi(pendencias, opcoes);
  await page.route(ROTA_DO_RASCUNHO, (route) => atender(route, configuracao));
  await responderLeituras(page);
}

async function responderLeituras(page: Page): Promise<void> {
  const processo = `selecao/processos-seletivos/${PROCESSO_ID}`;
  await responderCatalogos(
    page,
    [
      ['selecao/processos-seletivos', []],
      ['configuracao/tipos-de-fase', []],
      ['configuracao/precedencias-fase', []],
      [`${processo}/edital/anexos`, []],
      [`organizacao/unidades/${UNIDADE_ID}`, UNIDADE],
      [`${processo}/documentos-a-publicar`, [DOCUMENTO_CONFIRMADO_DO_EDITAL]],
    ],
    CABECALHOS,
  );
}
