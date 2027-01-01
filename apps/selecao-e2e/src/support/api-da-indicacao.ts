import type { Page, Route } from '@playwright/test';
import type { PeriodoDeTrabalhoDto } from '@uniplus/shared-data/selecao';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { CORS, SEM_CONTEUDO, problema } from './api-da-unidade-da-fase';
import { isolarDaApi } from './isolar-da-api';
import { responder, responderCom } from './responder';

/** A API da indicação da banca, simulada: a relação, o resumo e a gravação. */

const ID_DO_PROCESSO = '01a0d640-0000-7000-8000-0000000000a1';
const ID_DA_FASE = '01a0d640-0000-7000-8000-0000000000f1';
const ID_DA_ANALISE = '01a0d640-0000-7000-8000-00000000ba01';
const ID_DA_OUTRA_ANALISE = '01a0d640-0000-7000-8000-00000000ba02';
const PERMISSOES = [
  'selecao:processos:acompanhar',
  'selecao:bancas:consultar',
  'selecao:bancas:indicar',
];

export const ROTA_DA_INDICACAO = `/acompanhamento/processos/${ID_DO_PROCESSO}/fases/${ID_DA_FASE}/analises/${ID_DA_ANALISE}/indicacao`;

/** A segunda análise da fase, em que as mesmas pessoas também esperam banca. */
export const ROTA_DA_OUTRA_ANALISE = ROTA_DA_INDICACAO.replace(ID_DA_ANALISE, ID_DA_OUTRA_ANALISE);

const CABECALHOS = { ...CORS, 'access-control-expose-headers': 'x-total-count, link' };

const ROTULOS = {
  ENVIO_NAO_CONCLUIDO: 'Ainda não concluiu o envio',
  DADO_AUSENTE_NA_INSCRICAO: 'Falta um dado na inscrição',
  ESPERA_INDICACAO: 'Espera a indicação da unidade',
  ESPERA_DISTRIBUICAO: 'Espera a distribuição pelo sistema',
  COM_BANCA: 'Com banca',
} as const;

type Situacao = keyof typeof ROTULOS;

type Motivo = { readonly codigo: string; readonly rotulo: string };

export interface Pessoa {
  readonly convocacaoId: string;
  readonly numeroInscricao: string;
  readonly nome: string;
  readonly modalidade: { readonly codigo: string; readonly nome: string };
  readonly curso: string;
  readonly cidadeDoLocalDeOferta: string;
  readonly chamada: { readonly id: string; readonly numero: number };
  readonly situacao: { readonly codigo: Situacao; readonly rotulo: string };
  readonly motivosDaEsperaPorEntrevista: readonly Motivo[];
  readonly motivosParaRemarcarEntrevista: readonly Motivo[];
  readonly banca?: { readonly id: string; readonly numero: number };
}

const CHAMADA = { id: 'chamada', numero: 1 };

const situacao = (codigo: Situacao) => ({ codigo, rotulo: ROTULOS[codigo] });

function pessoa(convocacaoId: string, numeroInscricao: string, nome: string): Pessoa {
  return {
    convocacaoId,
    numeroInscricao,
    nome,
    modalidade: { codigo: 'LB_PCD', nome: 'Cota de baixa renda' },
    curso: 'Física',
    cidadeDoLocalDeOferta: 'Marabá',
    chamada: CHAMADA,
    situacao: situacao('ESPERA_INDICACAO'),
    motivosDaEsperaPorEntrevista: [],
    motivosParaRemarcarEntrevista: [],
  };
}

export const PRIMEIRA = pessoa('primeira', '2027000001', 'Ágata Exemplo da Silva');
export const SEGUNDA = pessoa('segunda', '2027000002', 'Bruno Exemplo de Souza');

export interface ServidorDaIndicacao {
  pessoas: Pessoa[];
  /** Outra pessoa indicou a banca da primeira antes: a próxima gravação é recusada. */
  outraIndicou: boolean;
  /** Os pedidos de indicação recebidos, na ordem. */
  readonly indicacoes: unknown[];
  /** Os corpos e os endereços das consultas da relação. */
  readonly consultas: { readonly url: string; readonly busca: string | null }[];
}

export function servidorDaIndicacao(): ServidorDaIndicacao {
  return { pessoas: [PRIMEIRA, SEGUNDA], outraIndicou: false, indicacoes: [], consultas: [] };
}

const BANCAS = [
  {
    bancaId: 'banca-1',
    numero: 1,
    prontaParaReceber: true,
    periodosDeTrabalho: [
      { numeroDaChamada: 1, iniciaEm: '2027-02-01T12:00:00Z', terminaEm: '2027-02-01T14:00:00Z' },
      { numeroDaChamada: 2, iniciaEm: '2027-02-02T12:00:00Z', terminaEm: '2027-02-02T14:00:00Z' },
    ] satisfies readonly PeriodoDeTrabalhoDto[],
    integrantes: [
      { nome: 'Zilda Exemplo', funcao: { codigo: 'PRESIDENCIA', rotulo: 'Presidência' } },
      { nome: 'Bruno Exemplo', funcao: { codigo: 'VICE_PRESIDENCIA', rotulo: 'Vice-presidência' } },
      { nome: 'Ágata Exemplo', funcao: { codigo: 'INTEGRANTE', rotulo: 'Integrante' } },
    ],
  },
  {
    bancaId: 'banca-2',
    numero: 2,
    prontaParaReceber: false,
    integrantes: [],
    periodosDeTrabalho: [],
  },
];

const MODO_MANUAL = {
  forma: { codigo: 'MANUAL', rotulo: 'Manual' },
  definida: true,
  etag: '"1"',
  aviso: null,
};

const SEGUNDA_ANALISE = {
  bancaDeclaradaId: ID_DA_OUTRA_ANALISE,
  rotulo: 'Banca da segunda análise',
};

function analises() {
  const analise = {
    bancaDeclaradaId: ID_DA_ANALISE,
    etapaId: null,
    podeAlterar: true,
    faseOrganizadaEmChamadas: true,
    rotulo: 'Banca de análise dos documentos',
    tipo: { codigo: 'BANCA_ANALISE_DOCUMENTAL', rotulo: 'Análise' },
    modalidades: [],
    bancas: BANCAS,
    formaDeEncaminhamento: MODO_MANUAL,
  };
  return { analises: [analise, { ...analise, ...SEGUNDA_ANALISE }] };
}

const INDICADAS_EM = '2027-01-29T12:00:00Z';

interface Consulta {
  readonly situacao: Situacao | null;
  readonly busca: string | null;
}

function atende({ situacao: atual, nome }: Pessoa, consulta: Consulta): boolean {
  const daSituacao = consulta.situacao === null || atual.codigo === consulta.situacao;
  return daSituacao && nome.toLowerCase().includes((consulta.busca ?? '').toLowerCase());
}

async function consultar(route: Route, servidor: ServidorDaIndicacao): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  const consulta = route.request().postDataJSON() as Consulta;
  servidor.consultas.push({ url: route.request().url(), busca: consulta.busca });
  const pagina = servidor.pessoas.filter((item) => atende(item, consulta));
  const headers = { ...CABECALHOS, 'x-total-count': String(pagina.length) };
  await responderCom(route, pagina, headers);
}

export function resumo(servidor: ServidorDaIndicacao) {
  const situacoes = (Object.keys(ROTULOS) as Situacao[]).map((codigo) => ({
    situacao: situacao(codigo),
    quantidade: servidor.pessoas.filter((item) => item.situacao.codigo === codigo).length,
  }));
  return {
    total: servidor.pessoas.length,
    situacoes,
    chamadas: [CHAMADA],
    bancas: [{ id: 'banca-1', numero: 1 }],
    modalidades: [PRIMEIRA.modalidade],
    cursos: [PRIMEIRA.curso],
    cidadesDoLocalDeOferta: [PRIMEIRA.cidadeDoLocalDeOferta],
  };
}

function encaminhar(servidor: ServidorDaIndicacao, ids: readonly string[]): void {
  const banca = { id: 'banca-1', numero: 1 };
  servidor.pessoas = servidor.pessoas.map((item) =>
    ids.includes(item.convocacaoId) ? { ...item, situacao: situacao('COM_BANCA'), banca } : item,
  );
}

async function recusar(route: Route, servidor: ServidorDaIndicacao): Promise<void> {
  encaminhar(servidor, [PRIMEIRA.convocacaoId]);
  const code = 'uniplus.selecao.indicacao_de_banca.ja_tem_banca';
  const causa = { code, field: 'convocacaoIds[0]', message: 'Já tem banca nesta análise.' };
  const body = JSON.stringify(problema(409, code, 'Já tem banca', [causa]));
  const contentType = 'application/problem+json';
  await route.fulfill({ status: 409, headers: CABECALHOS, contentType, body });
}

async function indicar(route: Route, servidor: ServidorDaIndicacao): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  const pedido = route.request().postDataJSON() as { convocacaoIds: string[] };
  servidor.indicacoes.push(pedido);
  if (servidor.outraIndicou) return recusar(route, servidor);
  encaminhar(servidor, pedido.convocacaoIds);
  const registrada = {
    quantidade: pedido.convocacaoIds.length,
    indicadasEm: INDICADAS_EM,
  };
  const body = JSON.stringify(registrada);
  await route.fulfill({ status: 201, headers: CABECALHOS, contentType: 'application/json', body });
}

export async function simularAIndicacao(page: Page, servidor: ServidorDaIndicacao): Promise<void> {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, PERMISSOES);
  await responder(page, /\/analises-com-bancas$/, () => analises(), CABECALHOS);
  await page.route(/\/convocacoes-da-analise\/consulta/, (route) => consultar(route, servidor));
  await responder(page, /\/convocacoes-da-analise\/resumo/, () => resumo(servidor), CABECALHOS);
  await page.route(/\/indicacoes-de-banca$/, (route) => indicar(route, servidor));
}
