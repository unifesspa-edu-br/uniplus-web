import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { CORS, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import { isolarDaApi } from './isolar-da-api';
import { responder, responderCom } from './responder';

/** A API dos convocados para a avaliação biopsicossocial, simulada: chamadas, totais e lista. */

const ID_DO_PROCESSO = '01a0d640-0000-7000-8000-0000000000a1';

export const ROTA_DOS_CONVOCADOS = `/processo-seletivo/${ID_DO_PROCESSO}/convocados-da-avaliacao-biopsicossocial`;

const CABECALHOS = { ...CORS, 'access-control-expose-headers': 'x-total-count, link' };

const AUDITIVA = { codigo: 'DEFICIENCIA_AUDITIVA', nome: 'Deficiência auditiva' };
const VISUAL = { codigo: 'DEFICIENCIA_VISUAL', nome: 'Deficiência visual' };
const FISICA = { codigo: 'DEFICIENCIA_FISICA', nome: 'Deficiência física' };
const MODALIDADE = { codigo: 'LB_PCD', nome: 'Cota de baixa renda' };

interface Convocado {
  readonly convocacaoId: string;
  readonly numeroInscricao: string;
  readonly nome?: string;
  readonly modalidade: typeof MODALIDADE;
  readonly deficiencias: readonly (typeof AUDITIVA)[];
}

/** Uma pessoa com duas deficiências e uma sem nome e sem deficiência informada. */
const CONVOCADOS: readonly Convocado[] = [
  {
    convocacaoId: 'primeira',
    numeroInscricao: '2027000001',
    nome: 'Ágata Exemplo da Silva',
    modalidade: MODALIDADE,
    deficiencias: [AUDITIVA, VISUAL],
  },
  {
    convocacaoId: 'segunda',
    numeroInscricao: '2027000002',
    modalidade: MODALIDADE,
    deficiencias: [],
  },
];

export interface ConsultaRecebida {
  readonly url: string;
  readonly corpo: Record<string, string>;
}

export interface ServidorDosConvocados {
  /** Os corpos e os endereços das consultas da lista, na ordem. */
  readonly consultas: ConsultaRecebida[];
}

export function servidorDosConvocados(): ServidorDosConvocados {
  return { consultas: [] };
}

const RESUMO = {
  totalDePessoas: CONVOCADOS.length,
  totaisPorDeficiencia: [
    { ...AUDITIVA, quantidade: 1 },
    { ...VISUAL, quantidade: 1 },
    { ...FISICA, quantidade: 0 },
  ],
  modalidades: [MODALIDADE],
};

function atende({ nome, deficiencias }: Convocado, corpo: Record<string, string>): boolean {
  const { tipoDeDeficiencia: tipo, busca = '' } = corpo;
  const doTipo = !tipo || deficiencias.some(({ codigo }) => codigo === tipo);
  return doTipo && (nome ?? '').toLowerCase().includes(busca.toLowerCase());
}

/** Sem filtro, uma pessoa por página, para a navegação ter para onde ir. */
function pagina(url: URL, encontradas: readonly Convocado[], filtrada: boolean) {
  if (filtrada) return { itens: encontradas, link: '' };
  const naSegunda = url.searchParams.get('cursor') === 'seguinte';
  const destino = naSegunda ? 'direction=prev&cursor=antes' : 'direction=next&cursor=seguinte';
  const rel = naSegunda ? 'prev' : 'next';
  const link = `<${url.origin}${url.pathname}?${destino}>; rel="${rel}"`;
  return { itens: [encontradas[naSegunda ? 1 : 0]], link };
}

async function consultar(route: Route, servidor: ServidorDosConvocados): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  const url = new URL(route.request().url());
  const corpo = route.request().postDataJSON() as Record<string, string>;
  servidor.consultas.push({ url: url.href, corpo });
  const encontradas = CONVOCADOS.filter((item) => atende(item, corpo));
  const { itens, link } = pagina(url, encontradas, Object.keys(corpo).length > 0);
  const headers = { ...CABECALHOS, 'x-total-count': String(encontradas.length), link };
  await responderCom(route, itens, headers);
}

export async function simularOsConvocados(
  page: Page,
  servidor: ServidorDosConvocados,
): Promise<void> {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, ['selecao:convocados-da-avaliacao-biopsicossocial:consultar']);
  const chamadas = [{ id: 'chamada', numero: 1 }];
  await responder(page, /\/convocados-[a-z-]+\/chamadas$/, { chamadas }, CABECALHOS);
  await responder(page, /\/convocados-[a-z-]+\/resumo$/, RESUMO, CABECALHOS);
  await page.route(/\/convocados-[a-z-]+\/consulta(\?|$)/, (route) => consultar(route, servidor));
}
