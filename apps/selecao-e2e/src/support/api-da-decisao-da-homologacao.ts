import type { Page, Route } from '@playwright/test';
import type { ItemDaApuracaoDto, PedidoDeParecer } from '@uniplus/shared-data/selecao';
import { INSCRICOES_DA_APURACAO } from '../fixtures/inscricoes-da-apuracao';
import { CORS, problema, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import { responderCom } from './responder';
import { recusaPeloAccept } from './accept-do-contrato';

export interface OpcoesDaDecisao {
  readonly faseId: string;
  readonly bancaId: string;
  readonly negarCapacidade?: boolean;
  readonly recusarPost?: boolean;
  readonly segurarEnvio?: Promise<void>;
  readonly resultadoPublicado?: boolean;
  readonly recusasPorAccept?: string[];
}

export interface EnvioDaDecisao {
  readonly corpo: PedidoDeParecer;
  readonly chave: string | undefined;
}

const CABECALHOS = {
  ...CORS,
  'access-control-expose-headers':
    'X-Total-Count, X-Versao-Regente-Id, X-Ciclo-Do-Item, X-Resultado-Publicado, Link',
  'X-Versao-Regente-Id': '00000000-0000-4000-8000-000000000010',
  'X-Ciclo-Do-Item': '1',
};

function motivo(id: string, sentido: string) {
  return {
    id,
    codigo: sentido,
    descricao: sentido === 'FAVORAVEL' ? 'Requisitos atendidos' : 'Requisitos não atendidos',
    sentido: { codigo: sentido, rotulo: sentido },
    tipo: { codigo: 'HOMOLOGACAO_DAS_INSCRICOES', rotulo: 'Homologação das inscrições' },
    subclassificacao: null,
    ativo: true,
  };
}

function correspondeSugestao(item: ItemDaApuracaoDto, params: URLSearchParams): boolean {
  const sugestao = params.get('sugestao');
  if (sugestao === 'SEM_SUGESTAO') return !item.sugestao;
  if (sugestao && item.sugestao?.codigo !== sugestao) return false;
  return true;
}

function corresponde(item: ItemDaApuracaoDto, params: URLSearchParams): boolean {
  if (!correspondeSugestao(item, params)) return false;
  const situacao = params.get('situacaoDoParecer');
  if (situacao === 'SEM_PARECER' && item.parecerVigente) return false;
  if (situacao === 'COM_PARECER' && !item.parecerVigente) return false;
  const numero = params.get('numeroDaInscricao');
  return !numero || item.numeroInscricao === numero;
}

function cabecalhosDaPagina(url: URL, total: number, proximo: number | null) {
  if (proximo !== null) url.searchParams.set('cursor', String(proximo));
  return {
    ...CABECALHOS,
    'X-Total-Count': String(total),
    ...(proximo === null ? {} : { Link: `<${url.href}>; rel="next"` }),
  };
}

function paginaDaApuracao(route: Route) {
  const url = new URL(route.request().url());
  const itens = INSCRICOES_DA_APURACAO.filter((item) => corresponde(item, url.searchParams));
  const inicio = Number(url.searchParams.get('cursor') ?? 0);
  const limite = Number(url.searchParams.get('limit') ?? itens.length);
  const pagina = itens.slice(inicio, inicio + limite);
  const proximo = inicio + limite < itens.length ? inicio + limite : null;
  const headers = cabecalhosDaPagina(url, itens.length, proximo);
  const corpo = url.pathname.endsWith('/identificadores')
    ? pagina.map(({ inscricaoId, numeroInscricao }) => ({ inscricaoId, numeroInscricao }))
    : pagina;
  return { corpo, headers };
}

async function listar(route: Route, publicado: boolean): Promise<void> {
  const { corpo, headers } = paginaDaApuracao(route);
  await responderCom(route, corpo, { ...headers, 'X-Resultado-Publicado': String(publicado) });
}

async function recusarDecisao(route: Route): Promise<void> {
  const code = 'uniplus.selecao.ato_da_banca.configuracao_mudou';
  await route.fulfill({
    status: 409,
    contentType: 'application/problem+json',
    headers: CORS,
    body: JSON.stringify(problema(409, code, 'A configuração mudou')),
  });
}

async function decidir(
  route: Route,
  envios: EnvioDaDecisao[],
  opcoes: OpcoesDaDecisao,
): Promise<void> {
  const corpo: PedidoDeParecer = route.request().postDataJSON();
  envios.push({ corpo, chave: route.request().headers()['idempotency-key'] });
  if (opcoes.segurarEnvio) await opcoes.segurarEnvio;
  if (opcoes.recusarPost) return recusarDecisao(route);
  await responderCom(
    route,
    { quantidadeDeDecisoes: corpo.inscricaoIds.length, decididoEm: '2026-12-18T02:50:00Z' },
    CABECALHOS,
  );
}

function capacidadesDe(opcoes: OpcoesDaDecisao) {
  return {
    gerarEnvioAoInep: false,
    importarRetornoDoInep: false,
    consultarRetornoDoInep: false,
    consultarEnviosDoInep: false,
    decidirHomologacao: !opcoes.negarCapacidade,
    bancasDeHomologacao: [
      { faseId: opcoes.faseId, bancaId: opcoes.bancaId, nome: 'Banca de homologação' },
    ],
  };
}

function listarOuResponderPreflight(route: Route, publicado: boolean) {
  return route.request().method() === 'OPTIONS'
    ? route.fulfill(SEM_CONTEUDO)
    : listar(route, publicado);
}

async function mockarLeituras(page: Page, opcoes: OpcoesDaDecisao): Promise<void> {
  const recusas = opcoes.recusasPorAccept ?? [];
  const responder = respostaProtegida(page, recusas);
  await responder(/\/capacidades-na-banca(?:\?.*)?$/, capacidadesDe(opcoes), CABECALHOS);
  await mockarMotivos(page, recusas);
  await page.route(
    /\/apuracao-da-homologacao(?:\/identificadores)?(?:\?.*)?$/,
    conferindoAccept(recusas, (route) =>
      listarOuResponderPreflight(route, !!opcoes.resultadoPublicado),
    ),
  );
}

async function mockarMotivos(page: Page, recusas: string[]): Promise<void> {
  const responder = respostaProtegida(page, recusas);
  await responder(
    /\/api\/selecao\/motivos-de-decisao(?:\?.*)?$/,
    [
      motivo('00000000-0000-4000-8000-000000000011', 'FAVORAVEL'),
      motivo('00000000-0000-4000-8000-000000000012', 'DESFAVORAVEL'),
    ],
    CABECALHOS,
  );
}

async function mockarVocabularios(page: Page, recusas: string[]): Promise<void> {
  await mockarSugestoes(page, recusas);
  await mockarSituacoes(page, recusas);
}

async function mockarSugestoes(page: Page, recusas: string[]): Promise<void> {
  const responder = respostaProtegida(page, recusas);
  await responder(
    /\/api\/selecao\/vocabularios\/sugestoes-apuracao(?:\?.*)?$/,
    [
      { codigo: 'DEFERIR', rotulo: 'Sugere deferir' },
      { codigo: 'NAO_DEFERIR', rotulo: 'Não sugere deferir' },
      { codigo: 'SEM_SUGESTAO', rotulo: 'Sem sugestão' },
    ],
    { ...CORS, 'content-type': 'application/vnd.uniplus.sugestao-apuracao.v1+json' },
  );
}

async function mockarSituacoes(page: Page, recusas: string[]): Promise<void> {
  const responder = respostaProtegida(page, recusas);
  await responder(
    /\/api\/selecao\/vocabularios\/situacoes-parecer-apuracao(?:\?.*)?$/,
    [
      { codigo: 'SEM_PARECER', rotulo: 'Sem parecer' },
      { codigo: 'COM_PARECER', rotulo: 'Com parecer' },
    ],
    { ...CORS, 'content-type': 'application/vnd.uniplus.situacao-parecer-apuracao.v1+json' },
  );
}

function conferindoAccept(recusas: string[], tratador: (route: Route) => Promise<void>) {
  return async (route: Route): Promise<void> => {
    const requisicao = route.request();
    if (!recusaPeloAccept(requisicao.method(), requisicao.url(), requisicao.headers()['accept'])) {
      return tratador(route);
    }
    recusas.push(requisicao.url());
    await route.fulfill({
      status: 406,
      contentType: 'application/problem+json',
      headers: CORS,
      body: JSON.stringify(problema(406, 'sobre:accept', 'Tipo de resposta não aceito')),
    });
  };
}

function respostaProtegida(page: Page, recusas: string[]) {
  return (rota: RegExp, corpo: unknown, headers: Record<string, string>) =>
    page.route(
      rota,
      conferindoAccept(recusas, async (route) => {
        if (route.request().method() === 'OPTIONS') {
          await route.fulfill({ status: 204, headers });
          return;
        }
        await responderCom(route, corpo, headers);
      }),
    );
}

async function mockarEnvio(
  page: Page,
  opcoes: OpcoesDaDecisao,
  envios: EnvioDaDecisao[],
  recusas: string[],
): Promise<void> {
  await page.route(
    /\/decisoes-da-homologacao(?:\?.*)?$/,
    conferindoAccept(recusas, (route) =>
      route.request().method() === 'OPTIONS'
        ? route.fulfill(SEM_CONTEUDO)
        : decidir(route, envios, opcoes),
    ),
  );
}

export async function mockarDecisaoDaHomologacao(
  page: Page,
  opcoes: OpcoesDaDecisao,
): Promise<EnvioDaDecisao[]> {
  const envios: EnvioDaDecisao[] = [];
  const recusas = opcoes.recusasPorAccept ?? [];
  await mockarLeituras(page, opcoes);
  await mockarVocabularios(page, recusas);
  await mockarEnvio(page, opcoes, envios, recusas);
  return envios;
}
