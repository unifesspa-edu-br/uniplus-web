import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  ComposicaoDaBancaDto,
  DesignacaoDaComposicaoDto,
  PedidoDeSubstituicao,
  SubstituicaoNaBancaDto,
} from '@uniplus/shared-data/selecao';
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
import { CORS, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import { isolarDaApi } from './isolar-da-api';
import { responder, responderCom } from './responder';

const ID_DA_BANCA = '01a0d640-0000-7000-8000-00000000ba01';
const NOME_DA_BANCA = 'Banca de análise documental';
const PERMISSOES = [
  'selecao:processos:acompanhar',
  'selecao:bancas:consultar',
  'selecao:bancas:designar',
];

export type Funcao = 'PRESIDENCIA' | 'VICE_PRESIDENCIA' | 'INTEGRANTE';

const ROTULOS_DAS_FUNCOES: Readonly<Record<Funcao, string>> = {
  PRESIDENCIA: 'Presidência',
  VICE_PRESIDENCIA: 'Vice-presidência',
  INTEGRANTE: 'Integrante',
};

interface Pessoa {
  readonly id: string;
  readonly nome: string;
  readonly funcao?: Funcao;
  readonly suplente?: boolean;
  readonly emMontagem?: boolean;
}

function titularidadeDe(suplente: boolean): DesignacaoDaComposicaoDto['titularidade'] {
  const codigo = suplente ? 'SUPLENTE' : 'TITULAR';
  return {
    codigo: codigo as DesignacaoDaComposicaoDto['titularidade']['codigo'],
    rotulo: suplente ? 'Suplente' : 'Titular',
  };
}

function estadoDe(emMontagem: boolean): DesignacaoDaComposicaoDto['estado'] {
  const codigo = emMontagem ? 'EM_MONTAGEM' : 'DESIGNADA';
  return {
    codigo: codigo as DesignacaoDaComposicaoDto['estado']['codigo'],
    rotulo: emMontagem ? 'Em montagem' : 'Designada',
  };
}

function funcaoDe(funcao: Funcao): DesignacaoDaComposicaoDto['funcao'] {
  return {
    codigo: funcao as DesignacaoDaComposicaoDto['funcao']['codigo'],
    rotulo: ROTULOS_DAS_FUNCOES[funcao],
  };
}

const VIGENCIA_CONFIRMADA = {
  vigenteDe: '2027-01-01T11:00:00Z',
  vigenteAte: null,
  vigente: true,
  portaria: 'Portaria 12/2027',
  portariaId: null,
  pessoaDaPortariaId: null,
  designadaEm: '2027-01-02T11:00:00Z',
  revogadaEm: null,
};

export function designacao(pessoa: Pessoa): DesignacaoDaComposicaoDto {
  return {
    ...VIGENCIA_CONFIRMADA,
    designacaoId: pessoa.id,
    nome: pessoa.nome,
    titularidade: titularidadeDe(pessoa.suplente ?? false),
    funcao: funcaoDe(pessoa.funcao ?? 'INTEGRANTE'),
    estado: estadoDe(pessoa.emMontagem ?? false),
  };
}

export const MARLENE: Pessoa = { id: 'marlene', nome: 'Marlene Teste', funcao: 'PRESIDENCIA' };
export const DIOGO: Pessoa = { id: 'diogo', nome: 'Diogo Teste', funcao: 'VICE_PRESIDENCIA' };
export const RENATO: Pessoa = { id: 'renato', nome: 'Renato Teste' };
export const ISABELLA: Pessoa = { id: 'isabella', nome: 'Isabella Teste', suplente: true };

/** De 08/02 às 08:00 a 10/02 às 18:00, na hora de Belém. */
export function substituicao(substituida: Pessoa, substituta: Pessoa): SubstituicaoNaBancaDto {
  return {
    id: `${substituida.id}-por-${substituta.id}`,
    designacaoSubstituidaId: substituida.id,
    designacaoSubstitutaId: substituta.id,
    iniciadaEm: '2027-02-08T11:00:00Z',
    encerradaEm: '2027-02-10T21:00:00Z',
    registradaEm: '2027-01-20T11:00:00Z',
  };
}

export interface ServidorDasSubstituicoes {
  designacoes: readonly DesignacaoDaComposicaoDto[];
  substituicoes: SubstituicaoNaBancaDto[];
  /** A hora da consulta, que é a da API e não a do navegador. */
  readonly consultadaEm: string;
  readonly pedidos: PedidoDeSubstituicao[];
}

export function servidorDasSubstituicoes(
  pessoas: readonly Pessoa[],
  substituicoes: readonly SubstituicaoNaBancaDto[] = [],
  consultadaEm = '2027-02-05T12:00:00Z',
): ServidorDasSubstituicoes {
  return {
    designacoes: pessoas.map(designacao),
    substituicoes: [...substituicoes],
    consultadaEm,
    pedidos: [],
  };
}

function processo() {
  const [fase] = PROCESSO_PUBLICADO_COMPLETO.cronogramaFases;
  const banca = bancaDaFaseDoServidor(tipoDoCatalogo(ID_DO_TIPO_ANALISE_DOCUMENTAL), {
    id: ID_DA_BANCA,
    nome: NOME_DA_BANCA,
  });
  return {
    ...PROCESSO_PUBLICADO_COMPLETO,
    situacao: situacaoDoProcesso('publicado'),
    cronogramaFases: [comBancasNaFase(fase, [banca])],
    etapas: [],
  };
}

const ANALISE_DA_BANCA: AnaliseSimulada = {
  organizadaEmChamadas: false,
  bancaDeclaradaId: ID_DA_BANCA,
  rotulo: NOME_DA_BANCA,
  modalidades: ['AC'],
  bancas: [{ bancaId: ID_DA_BANCA, numero: 1 }],
};

function composicaoDe(servidor: ServidorDasSubstituicoes): ComposicaoDaBancaDto {
  const { consultadaEm, designacoes, substituicoes } = servidor;
  return { consultadaEm, designacoes, substituicoes };
}

function substituicaoDoPedido(
  id: string,
  pedido: PedidoDeSubstituicao,
  registradaEm: string,
): SubstituicaoNaBancaDto {
  return {
    id,
    designacaoSubstituidaId: pedido.designacaoSubstituidaId,
    designacaoSubstitutaId: pedido.designacaoSubstitutaId ?? '',
    iniciadaEm: pedido.inicio,
    encerradaEm: pedido.fim,
    registradaEm,
  };
}

async function registrar(route: Route, servidor: ServidorDasSubstituicoes): Promise<void> {
  const pedido: PedidoDeSubstituicao = route.request().postDataJSON();
  servidor.pedidos.push(pedido);
  const id = `registrada-${servidor.pedidos.length}`;
  servidor.substituicoes.push(substituicaoDoPedido(id, pedido, servidor.consultadaEm));
  const corpo = JSON.stringify(id);
  await route.fulfill({ status: 201, headers: CORS, contentType: 'application/json', body: corpo });
}

async function encerrar(route: Route, servidor: ServidorDasSubstituicoes): Promise<void> {
  const id = new URL(route.request().url()).pathname.split('/').at(-2);
  servidor.substituicoes = servidor.substituicoes.map((item) =>
    item.id === id ? { ...item, encerradaEm: servidor.consultadaEm } : item,
  );
  await route.fulfill(SEM_CONTEUDO);
}

async function atenderABanca(route: Route, servidor: ServidorDasSubstituicoes): Promise<void> {
  const caminho = new URL(route.request().url()).pathname;
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  if (caminho.endsWith('/composicao')) return responderCom(route, composicaoDe(servidor), CORS);
  if (caminho.endsWith('/substituicoes')) return registrar(route, servidor);
  if (caminho.endsWith('/antecipacao-do-fim')) return encerrar(route, servidor);
  return route.abort('connectionrefused');
}

export async function simularABanca(page: Page, servidor: ServidorDasSubstituicoes): Promise<void> {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, PERMISSOES);
  const rotaDoProcesso = `/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}`;
  await responder(page, new RegExp(`${rotaDoProcesso}$`), processo(), CORS);
  await simularAnalisesDoProcesso(page, () => ANALISE_DA_BANCA, CORS);
  const analise = analiseComBancas(ID_DA_BANCA, {
    bancas: [{ ...bancaCadastrada(ID_DA_BANCA), nome: NOME_DA_BANCA }],
  });
  await responderAnalisesDaFase(page, () => [analise], CORS);
  await responder(page, /\/portarias$/, [], CORS);
  await page.route(new RegExp(`/bancas/${ID_DA_BANCA}/`), (route) =>
    atenderABanca(route, servidor),
  );
}

export const composicaoNaTela = (page: Page): Locator => page.locator('sel-integrantes-da-banca');
export const avisos = (page: Page): Locator =>
  composicaoNaTela(page).locator('.integrantes__avisos[role="status"]');
export const janela = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Registrar substituição' });
export const substituidaNaJanela = (page: Page): Locator =>
  janela(page).getByRole('combobox', { name: /^Quem será substituído/ });
export const substitutaNaJanela = (page: Page): Locator =>
  janela(page).getByRole('combobox', { name: /^Quem substitui/ });
export const tabelaDasSubstituicoes = (page: Page): Locator =>
  page.getByRole('region', { name: `Substituições registradas da banca ${NOME_DA_BANCA}` });
export const botaoSubstituir = (page: Page, nome: string): Locator =>
  page.getByRole('button', { name: new RegExp(`^Substituir\\s*${nome} na banca$`) });
export const botaoGeral = (page: Page): Locator =>
  composicaoNaTela(page).getByRole('button', { name: 'Registrar substituição', exact: true });
export const botaoDoVice = (page: Page): Locator =>
  page.getByRole('button', { name: 'Registrar substituto do vice' });

export async function abrirAAbaDasBancas(page: Page): Promise<void> {
  await page.goto(`/acompanhamento/processos/${ID_DO_PROCESSO_COMPLETO}?aba=bancas`);
}

export async function abrirABanca(page: Page): Promise<void> {
  await page
    .locator('sel-banca-do-processo')
    .getByRole('button', { name: new RegExp(`^${NOME_DA_BANCA}`) })
    .click();
}

export async function abrirAComposicao(
  page: Page,
  servidor: ServidorDasSubstituicoes,
): Promise<void> {
  await simularABanca(page, servidor);
  await abrirAAbaDasBancas(page);
  await abrirABanca(page);
  await expect(composicaoNaTela(page).getByRole('table').first()).toBeVisible();
}

export async function preencherPeriodoEMotivo(page: Page): Promise<void> {
  await janela(page).getByLabel('Início da substituição').fill('2027-02-08T08:00');
  await janela(page).getByLabel('Fim da substituição').fill('2027-02-10T18:00');
  await janela(page).getByLabel('Motivo').fill('Afastamento');
}

export async function enviarASubstituicao(page: Page): Promise<void> {
  await janela(page).getByRole('button', { name: 'Registrar substituição' }).click();
  await expect(janela(page)).toBeHidden();
}
