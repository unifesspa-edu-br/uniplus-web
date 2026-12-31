import type { Page, Route } from '@playwright/test';
import { PRIMEIRA, resumo, servidorDaIndicacao } from './api-da-indicacao';
import { CORS, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import {
  abrirADistribuicao,
  servidorDoModo,
  type ServidorDoModo,
} from './api-do-modo-de-distribuicao';
import { responderCom } from './responder';

export const NOME_DA_ANALISE = 'Banca de heteroidentificação';
export const TEXTO_DA_QUANTIDADE = '12 pessoas esperam a indicação da banca';
export const TEXTO_DA_FALHA = 'Não foi possível ler quantas pessoas esperam a indicação da banca';

export function resumoSimulado() {
  const indicacao = servidorDaIndicacao();
  indicacao.pessoas = Array.from({ length: 12 }, (_, indice) => ({
    ...PRIMEIRA,
    convocacaoId: `pessoa-${indice}`,
  }));
  return { indicacao, pedidos: 0, falha: false };
}

export type ResumoSimulado = ReturnType<typeof resumoSimulado>;

async function atenderResumo(route: Route, servidor: ResumoSimulado): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  servidor.pedidos += 1;
  if (servidor.falha) return route.fulfill({ status: 503, headers: CORS });
  await responderCom(route, resumo(servidor.indicacao), CORS);
}

export async function abrirComResumo(
  page: Page,
  resumoDaAnalise: ResumoSimulado,
  opcoes: { indicar?: boolean; modo?: ServidorDoModo } = {},
): Promise<void> {
  await abrirADistribuicao(page, opcoes.modo ?? servidorDoModo(), {
    permissoes: opcoes.indicar ? ['selecao:bancas:indicar'] : [],
    preparar: async () => {
      await page.route(/\/convocacoes-da-analise\/resumo(?:\?.*)?$/, (route) =>
        atenderResumo(route, resumoDaAnalise),
      );
    },
  });
}
