import { PAPEL_DEFINITIVO } from '../fixtures/valor-do-enum';
import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type { FaseCronogramaDto } from '@uniplus/shared-data/selecao';
import {
  FASES_DO_CATALOGO,
  DADOS_DO_CANDIDATO,
  TIPOS_DE_ATO,
  UNIDADE_ADMINISTRADORA,
  UNIDADE_CEPS,
  UNIDADE_CGA,
} from '../fixtures/cenario-da-unidade-da-fase';
import { TIPOS_DE_PROCESSO } from '../fixtures/consulta-da-medicina';
import { comProdutoNaFase, comUnidadeNaFase } from '../fixtures/cronograma-do-servidor';
import {
  ATO_PUBLICADO,
  ID_DO_PROCESSO_COMPLETO,
  PROCESSO_PUBLICADO_COMPLETO,
  UNIDADE_RESPONSAVEL_DA_FASE,
} from '../fixtures/processo-publicado-completo';
import { formulariosNaFase } from './formularios-na-fase';
import { leituraDoProcessoCompleto } from './leituras-do-processo-completo';
import { PERMISSOES_DO_LEANDRO } from './permissoes';
import { mockarRegrasDoCatalogoDasVagas } from './regras-do-catalogo-das-vagas';
import { responder, responderCatalogos, responderCom } from './responder';
import { TIPOS_DE_DECISAO_DA_API } from './vocabulario-de-tipos-de-decisao';

export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
};

const PROBLEM_JSON = 'application/problem+json';
export const SEM_CONTEUDO = { status: 204, headers: CORS };
const ROTA_DO_PROCESSO = new RegExp(`/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}`);
const ROTA_DO_ATO_PUBLICADO = new RegExp(`/api/publicacoes/atos/${ATO_PUBLICADO.id}$`);
export const PRODUTO_DEFINITIVO = {
  id: '01a0d640-0000-7000-8000-0000000000d2',
  atoCodigo: 'RESULTADO_FINAL',
  papel: PAPEL_DEFINITIVO,
};

type UnidadeDaFase = typeof UNIDADE_RESPONSAVEL_DA_FASE | null;

export interface Capturado {
  readonly cronogramas: { unidadeResponsavelId: string | null }[][];
  readonly publicacoes: unknown[];
  fase: FaseCronogramaDto;
  publicado: boolean;
  recusaDeUnidade: boolean;
}

function faseDoProcesso(unidadeDaFase: UnidadeDaFase): FaseCronogramaDto {
  const [primeira] = PROCESSO_PUBLICADO_COMPLETO.cronogramaFases;
  return comUnidadeNaFase(comProdutoNaFase(primeira, PRODUTO_DEFINITIVO), unidadeDaFase);
}

export function novoCapturado(unidadeDaFase: UnidadeDaFase): Capturado {
  return {
    cronogramas: [],
    publicacoes: [],
    fase: faseDoProcesso(unidadeDaFase),
    publicado: false,
    recusaDeUnidade: false,
  };
}

export function problema(status: number, code: string, title: string, errors?: unknown) {
  return {
    type: 'about:blank',
    title,
    status,
    code,
    traceId: '00000000000000000000000000000001',
    errors,
  };
}

export async function recusar(route: Route, corpo: unknown, status = 422): Promise<void> {
  await route.fulfill({
    status,
    contentType: PROBLEM_JSON,
    headers: CORS,
    body: JSON.stringify(corpo),
  });
}

export async function mockarCatalogos(page: Page): Promise<void> {
  const unidades = [UNIDADE_CEPS, UNIDADE_CGA, UNIDADE_ADMINISTRADORA];
  await responder(page, /\/api\//, [], CORS);
  await mockarRegrasDoCatalogoDasVagas(page);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  await responder(page, /\/api\/configuracao\/tipos-processo(\?.*)?$/, TIPOS_DE_PROCESSO, CORS);
  await responder(page, /\/api\/configuracao\/tipos-de-fase(\?.*)?$/, FASES_DO_CATALOGO, CORS);
  await responder(page, /\/api\/configuracao\/dados-candidato(\?.*)?$/, DADOS_DO_CANDIDATO, CORS);
  await responder(page, /\/api\/publicacoes\/tipos-ato(\?.*)?$/, TIPOS_DE_ATO, CORS);
  await responder(page, /\/api\/organizacao\/unidades(\?.*)?$/, unidades, CORS);
  await responder(page, ROTA_DO_ATO_PUBLICADO, ATO_PUBLICADO, CORS);
  await responderCatalogos(page, [TIPOS_DE_DECISAO_DA_API], CORS);
}

function detalheDoProcesso(capturado: Capturado) {
  return {
    ...PROCESSO_PUBLICADO_COMPLETO,
    situacao: capturado.publicado
      ? { codigo: 'PUBLICADO', rotulo: 'Publicado' }
      : { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
    cronogramaFases: [capturado.fase, ...PROCESSO_PUBLICADO_COMPLETO.cronogramaFases.slice(1)],
    formularios: formulariosNaFase(capturado.fase.id),
    atendimentoEspecializado: null,
    regrasDeComprovacao: PROCESSO_PUBLICADO_COMPLETO.regrasDeComprovacao.slice(0, 1),
    classificacao: { ...PROCESSO_PUBLICADO_COMPLETO.classificacao, regrasEliminacao: [] },
  };
}

async function ler(route: Route, capturado: Capturado, caminho: string): Promise<void> {
  const corpo = caminho.endsWith(ID_DO_PROCESSO_COMPLETO)
    ? detalheDoProcesso(capturado)
    : leituraDoProcessoCompleto(caminho);
  if (corpo === undefined) await route.fulfill({ status: 404, headers: CORS });
  else await responderCom(route, corpo, CORS);
}

function unidadeEscolhida(cronograma: { unidadeResponsavelId: string | null }[]) {
  const [fase] = cronograma;
  const escolhida = [UNIDADE_CEPS, UNIDADE_CGA].find(
    (unidade) => unidade.id === fase?.unidadeResponsavelId,
  );
  if (!escolhida) return null;
  const { sigla, slug, nome } = escolhida;
  return { origemId: escolhida.id, sigla, slug, nome };
}

async function recusarUnidade(route: Route): Promise<void> {
  const erro = {
    field: 'fases[0].unidadeResponsavelId',
    code: 'uniplus.selecao.fase_cronograma.unidade_responsavel_nao_encontrada',
    message: 'A unidade responsável da fase não está mais no cadastro.',
  };
  await recusar(route, problema(422, 'uniplus.validacao', 'Validação', [erro]));
}

async function gravarCronograma(
  route: Route,
  capturado: Capturado,
  cronograma: { unidadeResponsavelId: string | null }[],
): Promise<void> {
  capturado.cronogramas.push(cronograma);
  if (capturado.recusaDeUnidade) {
    await recusarUnidade(route);
    return;
  }
  capturado.fase = comUnidadeNaFase(capturado.fase, unidadeEscolhida(cronograma));
  await route.fulfill(SEM_CONTEUDO);
}

async function publicar(route: Route, capturado: Capturado, comando: unknown): Promise<void> {
  capturado.publicacoes.push(comando);
  if (capturado.fase.cronograma.unidadeResponsavel === null) {
    const titulo = 'A fase precisa de unidade responsável para publicar.';
    const code = 'uniplus.selecao.processo_seletivo.fase_sem_unidade_responsavel';
    await recusar(route, problema(422, code, titulo));
    return;
  }
  capturado.publicado = true;
  await route.fulfill(SEM_CONTEUDO);
}

async function escrever(route: Route, capturado: Capturado, caminho: string): Promise<void> {
  const corpo = route.request().postDataJSON();
  if (caminho.endsWith('/cronograma-fases')) return gravarCronograma(route, capturado, corpo);
  if (caminho.endsWith('/publicacao')) return publicar(route, capturado, corpo);
  if (caminho.endsWith('/distribuicao-vagas/simulacao')) {
    return responderCom(route, PROCESSO_PUBLICADO_COMPLETO.distribuicaoVagas, CORS);
  }
  return route.fulfill(SEM_CONTEUDO);
}

async function atenderOProcesso(route: Route, capturado: Capturado): Promise<void> {
  const request = route.request();
  const caminho = new URL(request.url()).pathname;
  if (request.method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  if (request.method() === 'GET') return ler(route, capturado, caminho);
  return escrever(route, capturado, caminho);
}

export async function mockarApi(page: Page, capturado: Capturado): Promise<void> {
  await mockarCatalogos(page);
  await page.route(ROTA_DO_PROCESSO, (route: Route) => atenderOProcesso(route, capturado));
}
