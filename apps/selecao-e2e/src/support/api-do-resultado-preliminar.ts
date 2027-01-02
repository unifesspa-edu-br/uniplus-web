import type { Page } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';

import { PREVISTOS_DO_PROCESSO, PROCESSO_ID } from '../fixtures/processo-da-revisao';
import {
  CAMPOS_DIVULGAVEIS,
  CHAMADA_COM_RESULTADO,
  CONFERENCIA_DA_CHAMADA,
  PESSOA_INDEFERIDA,
} from '../fixtures/resultado-preliminar';
import { entrarEAbrir } from './api-das-publicacoes-da-fase';
import { CORS_HEADERS } from './api-da-revisao';
import { problema, recusar } from './api-da-unidade-da-fase';
import { isolarDaApi } from './isolar-da-api';
import { responder } from './responder';

const DO_PROCESSO = `/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const DA_CHAMADA = `${DO_PROCESSO}/fases/[^/]+/chamadas/[^/]+/produtos/[^/]+/resultado-preliminar`;

const ROTAS = {
  previstos: new RegExp(`${DO_PROCESSO}/produtos-previstos$`),
  campos: /\/api\/selecao\/campos-divulgacao$/,
  chamadas: new RegExp(`${DO_PROCESSO}/resultados-preliminares$`),
  conferencia: new RegExp(`${DA_CHAMADA}$`),
  pessoas: new RegExp(`${DA_CHAMADA}/pessoas(\\?.*)?$`),
};

const CABECALHOS = { ...CORS_HEADERS, 'access-control-expose-headers': 'Link' };

const PROXIMA_PAGINA = '<http://localhost/pessoas?cursor=c2&direction=next>; rel="next"';

export const LISTA = `/processo-seletivo/${PROCESSO_ID}/resultados-preliminares`;
export const CHAMADA =
  `${LISTA}/fases/${CHAMADA_COM_RESULTADO.faseId}/chamadas/${CHAMADA_COM_RESULTADO.chamadaId}` +
  `/produtos/${CHAMADA_COM_RESULTADO.produto.produtoId}`;

export type Leitura = 'chamadas' | 'conferencia' | 'pessoas';

export interface Cenario {
  readonly chamadas?: readonly unknown[];
  readonly conferencia?: object;
  readonly pessoas?: readonly unknown[];
  readonly haOutraPaginaDePessoas?: boolean;
  /** A leitura que a API recusa, e como. */
  readonly recusa?: Recusa;
  /** As simulações que precisam valer já na primeira leitura da tela. */
  readonly antesDeAbrir?: () => Promise<void>;
}

export interface Recusa {
  readonly leitura: Leitura;
  readonly status: 403 | 404;
  readonly detalhe: string;
}

const RESPOSTAS_PADRAO = {
  chamadas: [CHAMADA_COM_RESULTADO],
  conferencia: CONFERENCIA_DA_CHAMADA,
  pessoas: [PESSOA_INDEFERIDA],
};

async function simularLeituras(page: Page, cenario: Cenario): Promise<void> {
  const corpos = { ...RESPOSTAS_PADRAO, ...cenario };
  for (const leitura of ['chamadas', 'conferencia', 'pessoas'] as const) {
    const temLink = leitura === 'pessoas' && cenario.haOutraPaginaDePessoas;
    const cabecalhos = temLink ? { ...CABECALHOS, link: PROXIMA_PAGINA } : CABECALHOS;
    await responder(page, ROTAS[leitura], corpos[leitura], cabecalhos);
  }
}

/** Instale depois das leituras: a última rota registrada vence. */
async function simularRecusa(page: Page, { leitura, status, detalhe }: Recusa): Promise<void> {
  const corpo = { ...problema(status, 'uniplus.teste.recusa', detalhe), detail: detalhe };
  await page.route(ROTAS[leitura], (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CABECALHOS })
      : recusar(route, corpo, status),
  );
}

/** Entra como quem publica os documentos de uma fase e abre a rota, com a API simulada. */
export async function abrirComoQuemPublica(
  page: Page,
  rota: string,
  cenario: Cenario = {},
): Promise<void> {
  await isolarDaApi(page);
  const previstos = { ...PREVISTOS_DO_PROCESSO, nomeDoProcesso: 'Processo Seletivo de teste' };
  await responder(page, ROTAS.previstos, previstos, CABECALHOS);
  await responder(page, ROTAS.campos, CAMPOS_DIVULGAVEIS, CABECALHOS);
  await simularLeituras(page, cenario);
  if (cenario.recusa) await simularRecusa(page, cenario.recusa);
  await mockPermissoesEfetivas(page, ['selecao:documentos-da-fase:publicar']);
  await cenario.antesDeAbrir?.();
  await entrarEAbrir(page, rota);
}
