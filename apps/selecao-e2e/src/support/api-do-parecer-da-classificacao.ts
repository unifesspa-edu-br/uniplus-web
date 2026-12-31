import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  InscricaoComParecerDto,
  PedidoDoParecerDaClassificacao,
  SituacaoDosPareceresDto,
} from '@uniplus/shared-data/selecao';
import { CORS, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import { problema, type Resposta } from './api-do-parecer-dos-documentos';
import { responder, responderCom } from './responder';

export const FASE_DA_CLASSIFICACAO = '00000000-0000-4000-8000-0000000000f1';
export const BANCA_DA_CLASSIFICACAO = '00000000-0000-4000-8000-0000000000b1';
export const CALCULO = '00000000-0000-4000-8000-0000000000c1';
export const MOTIVO_DESFAVORAVEL = '00000000-0000-4000-8000-0000000000d2';
export const INSCRICOES_ELIMINADAS = [
  '00000000-0000-4000-8000-0000000000e1',
  '00000000-0000-4000-8000-0000000000e2',
];

export interface EnvioDoParecer {
  readonly corpo: PedidoDoParecerDaClassificacao;
  readonly chave: string | undefined;
}

export interface SimulacaoDoParecer {
  readonly envios: EnvioDoParecer[];
  recusa: Resposta | null;
  calculoRefeito: boolean;
  leiturasDaSituacao: number;
}

const CABECALHOS = { ...CORS, 'access-control-expose-headers': 'X-Total-Count, Link' };

function motivo(motivoId: string, codigo: 'FAVORAVEL' | 'DESFAVORAVEL', descricao: string) {
  const rotulo = codigo === 'FAVORAVEL' ? 'favorável' : 'desfavorável';
  return { motivoId, codigo, descricao, sentido: { codigo, rotulo } };
}

const SITUACAO: SituacaoDosPareceresDto = {
  produtoId: '00000000-0000-4000-8000-0000000000a1',
  nome: 'Resultado preliminar',
  situacao: { codigo: 'CALCULADA', rotulo: 'Classificação calculada' },
  calculo: { id: CALCULO, numeroDoCalculo: 1, calculadoEm: '2026-12-23T12:00:00Z' },
  resultadoPublicado: false,
  aceitaParecer: true,
  motivoDeNaoAceitar: null,
  aceitaApontamento: false,
  motivoDeNaoAceitarApontamento: null,
  totais: { inscricoes: 3, comParecerQueVale: 0, semParecer: 3, parecerDeixouDeValer: 0 },
  gruposDeCausas: [
    {
      grupo: '1-0',
      causas: [{ codigo: 'REDACAO', rotulo: 'Redação', descricao: 'Redação abaixo de 400 pontos' }],
      inscricoes: 2,
      pendentes: 2,
    },
  ],
  motivos: [
    motivo('00000000-0000-4000-8000-0000000000d1', 'FAVORAVEL', 'Cálculo confere'),
    motivo(MOTIVO_DESFAVORAVEL, 'DESFAVORAVEL', 'Eliminação confere'),
  ],
};

function cursoDeFisica(eliminada: boolean): InscricaoComParecerDto['cursos'][number] {
  return {
    ofertaCursoOrigemId: '00000000-0000-4000-8000-0000000000f1',
    opcao: 1,
    nome: 'Física',
    eliminada,
    posicao: null,
    notaFinal: null,
    notaSemAcrescimo: null,
    acrescimoAplicado: null,
    empateSemCriterio: null,
    causas: [],
  };
}

function sentidoDe(eliminada: boolean): InscricaoComParecerDto['sentido'] {
  return eliminada
    ? { codigo: 'DESFAVORAVEL', rotulo: 'desfavorável' }
    : { codigo: 'FAVORAVEL', rotulo: 'favorável' };
}

function inscricao(
  inscricaoId: string,
  numeroInscricao: string,
  eliminada: boolean,
): InscricaoComParecerDto {
  return {
    inscricaoId,
    numeroInscricao,
    sentido: sentidoDe(eliminada),
    grupoDeCausas: eliminada ? '1-0' : null,
    causas: eliminada ? SITUACAO.gruposDeCausas[0].causas : [],
    cursos: [cursoDeFisica(eliminada)],
    parecer: null,
  };
}

const INSCRICOES: readonly InscricaoComParecerDto[] = [
  inscricao('00000000-0000-4000-8000-0000000000e0', '2027000001', false),
  inscricao(INSCRICOES_ELIMINADAS[0], '2027000002', true),
  inscricao(INSCRICOES_ELIMINADAS[1], '2027000003', true),
];

function capacidades() {
  return {
    gerarEnvioAoInep: false,
    importarRetornoDoInep: false,
    consultarRetornoDoInep: false,
    consultarEnviosDoInep: false,
    resolverConflitoDoInep: false,
    decidirHomologacao: false,
    bancasDeHomologacao: [],
    emitirParecerDaClassificacao: true,
    bancasDaClassificacao: [
      { faseId: FASE_DA_CLASSIFICACAO, bancaId: BANCA_DA_CLASSIFICACAO, nome: 'Banca avaliadora' },
    ],
  };
}

async function registrarParecer(route: Route, simulacao: SimulacaoDoParecer): Promise<void> {
  const corpo: PedidoDoParecerDaClassificacao = route.request().postDataJSON();
  simulacao.envios.push({ corpo, chave: route.request().headers()['idempotency-key'] });
  if (simulacao.recusa) return responderRecusa(route, simulacao.recusa);
  await responderCom(
    route,
    { quantidadeDePareceres: corpo.inscricaoIds.length, decididoEm: '2026-12-23T13:00:00Z' },
    CABECALHOS,
  );
}

async function responderRecusa(route: Route, recusa: Resposta): Promise<void> {
  await route.fulfill({
    status: recusa.status,
    headers: CORS,
    contentType: 'application/problem+json',
    body: JSON.stringify(recusa.corpo),
  });
}

/** O que a API faz com quem não pode ver: omite o número ou recusa a lista inteira. */
export type AcessoAosDados = 'completo' | 'sem-numero' | 'recusado';

function listar(route: Route, acesso: AcessoAosDados): Promise<void> {
  if (acesso === 'recusado') return route.fulfill({ status: 404, headers: CORS });
  const inscricoes =
    acesso === 'completo'
      ? INSCRICOES
      : INSCRICOES.map((item) => ({ ...item, numeroInscricao: undefined }));
  return responderCom(route, inscricoes, {
    ...CABECALHOS,
    'X-Total-Count': String(inscricoes.length),
  });
}

function listarOuRegistrar(
  route: Route,
  simulacao: SimulacaoDoParecer,
  acesso: AcessoAosDados,
): Promise<void> {
  const metodo = route.request().method();
  if (metodo === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  if (metodo === 'POST') return registrarParecer(route, simulacao);
  return listar(route, acesso);
}

function situacaoAtual(simulacao: SimulacaoDoParecer): SituacaoDosPareceresDto[] {
  simulacao.leiturasDaSituacao += 1;
  const calculo = simulacao.calculoRefeito
    ? {
        id: '00000000-0000-4000-8000-0000000000c2',
        numeroDoCalculo: 2,
        calculadoEm: '2026-12-23T13:00:00Z',
      }
    : SITUACAO.calculo;
  return [{ ...SITUACAO, calculo }];
}

async function isolarApi(page: Page): Promise<void> {
  const corpo = problema(404, 'uniplus.nao_simulado', 'Rota não simulada').corpo;
  await page.route(/\/api\//, (route) =>
    route.fulfill({ status: 404, headers: CORS, body: JSON.stringify(corpo) }),
  );
  await mockPermissoesEfetivas(page, []);
}

async function responderPareceres(
  page: Page,
  simulacao: SimulacaoDoParecer,
  acesso: AcessoAosDados,
): Promise<void> {
  const situacao = /\/pareceres-da-classificacao\/situacao$/;
  await responder(page, situacao, () => situacaoAtual(simulacao), CABECALHOS);
  await page.route(/\/pareceres-da-classificacao(?:\?.*)?$/, (route) =>
    listarOuRegistrar(route, simulacao, acesso),
  );
}

export async function mockarParecerDaClassificacao(
  page: Page,
  acesso: AcessoAosDados = 'completo',
): Promise<SimulacaoDoParecer> {
  const simulacao: SimulacaoDoParecer = {
    envios: [],
    recusa: null,
    calculoRefeito: false,
    leiturasDaSituacao: 0,
  };
  await isolarApi(page);
  await responder(page, /\/capacidades-na-banca(?:\?.*)?$/, capacidades(), CABECALHOS);
  await responderPareceres(page, simulacao, acesso);
  return simulacao;
}
