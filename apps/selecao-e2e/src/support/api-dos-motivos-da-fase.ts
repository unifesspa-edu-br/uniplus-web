import { expect, type Page, type Route, type TestInfo } from '@playwright/test';
import { ID_DO_PROCESSO_COMPLETO } from '../fixtures/processo-publicado-completo';
import { CORS, problema, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import {
  novoServidorDosTiposDeDecisao,
  mockarServidorDosTiposDeDecisao,
} from './api-dos-tipos-de-decisao';
import { abrirAFase, entrarNoCronograma } from './passo-das-decisoes';
import { responderCom } from './responder';

export const DESCRICOES = [
  'Sem resultado no ENEM.',
  'Inscrição fora do prazo.',
  'Documento desativado.',
] as const;
const TIPO = { codigo: 'HOMOLOGACAO_DAS_INSCRICOES', rotulo: 'Homologação das inscrições' };
const SENTIDO = { codigo: 'DESFAVORAVEL', rotulo: 'Desfavorável' };
const CADASTRO = DESCRICOES.map((descricao, indice) => ({
  id: `01960000-0000-7000-0000-0000000000a${indice + 1}`,
  codigo: `MOTIVO_${indice + 1}`,
  descricao,
  tipo: TIPO,
  sentido: SENTIDO,
  subclassificacao: null,
  ativo: indice !== 2,
}));

export interface ServidorDosMotivos {
  escolhidos: string[];
  pedidos: string[];
  recusar: boolean;
  espera: Promise<void> | null;
  liberar: () => void;
  faseId: string;
}

export function novoServidorDosMotivos(): ServidorDosMotivos {
  return {
    escolhidos: [CADASTRO[0].id, CADASTRO[2].id],
    pedidos: [],
    recusar: false,
    espera: null,
    liberar: () => undefined,
    faseId: '',
  };
}

export function pararAGravacao(servidor: ServidorDosMotivos): void {
  servidor.espera = new Promise<void>((resolver) => {
    servidor.liberar = resolver;
  });
}

function escolhaDoProcesso(servidor: ServidorDosMotivos) {
  return CADASTRO.filter((motivo) => servidor.escolhidos.includes(motivo.id)).map((motivo) => ({
    motivoDeDecisaoId: motivo.id,
    codigo: motivo.codigo,
    descricao: motivo.descricao,
    tipo: TIPO,
    sentido: SENTIDO,
    subclassificacao: null,
    lugar: { tipoFaseOrigemId: servidor.faseId, etapaId: null },
    vigencia: { versaoDoEditalDeEntrada: 1, versaoDoEditalDeSaida: null },
    justificativaDaInclusao: null,
  }));
}

async function recusar(route: Route): Promise<void> {
  await route.fulfill({
    status: 503,
    headers: CORS,
    contentType: 'application/problem+json',
    body: JSON.stringify(
      problema(503, 'uniplus.concorrencia.espera_esgotada', 'A escolha foi recusada'),
    ),
  });
}

async function gravar(route: Route, servidor: ServidorDosMotivos): Promise<void> {
  const requisicao = route.request();
  const id = new URL(requisicao.url()).pathname.split('/').pop() ?? '';
  servidor.pedidos.push(id);
  if (servidor.espera) await servidor.espera;
  if (servidor.recusar) {
    servidor.recusar = false;
    return recusar(route);
  }
  servidor.escolhidos = servidor.escolhidos.filter((escolhido) => escolhido !== id);
  if (requisicao.method() === 'PUT') servidor.escolhidos.push(id);
  await route.fulfill(SEM_CONTEUDO);
}

async function atenderEscolha(route: Route, servidor: ServidorDosMotivos): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  if (route.request().method() === 'GET') {
    return responderCom(route, escolhaDoProcesso(servidor), CORS);
  }
  return gravar(route, servidor);
}

async function mockarMotivos(page: Page, servidor: ServidorDosMotivos): Promise<void> {
  await page.route(/\/api\/selecao\/motivos-de-decisao(?:\?.*)?$/, (route) =>
    responderCom(route, CADASTRO, CORS),
  );
  await page.route(
    new RegExp(
      `/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}/(?:fases/[^/]+/)?motivos-de-decisao(?:/[^?]+)?(?:\\?.*)?$`,
    ),
    (route) => atenderEscolha(route, servidor),
  );
}

async function aguardarMotivos(page: Page): Promise<void> {
  await expect(
    page.getByRole('heading', { name: 'Motivos de decisão', level: 3 }).first(),
  ).toBeVisible();
  for (const descricao of DESCRICOES) {
    await expect(page.getByText(descricao, { exact: false }).first()).toBeVisible();
  }
}

export async function abrirMotivos(
  page: Page,
  testInfo: TestInfo,
  servidor: ServidorDosMotivos,
): Promise<void> {
  const processo = novoServidorDosTiposDeDecisao('rascunho', [TIPO.codigo]);
  servidor.faseId = processo.fase.tipoFase.origemId;
  await mockarServidorDosTiposDeDecisao(page, processo);
  await mockarMotivos(page, servidor);
  await entrarNoCronograma(page, testInfo);
  await abrirAFase(page);
  await aguardarMotivos(page);
}
