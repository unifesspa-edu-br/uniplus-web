import { expect, type Page, type Route } from '@playwright/test';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import {
  ACOES,
  BANCA,
  RESUMO,
  SESSAO_PRESENCIAL,
  URL_DA_AGENDA,
} from '../fixtures/sessoes-da-banca';
import { ServidorDasSessoes, type Gravacao } from './api-das-sessoes-da-banca';

export const SESSAO_COM_PRESENCA: SessaoAgendadaDto = {
  ...SESSAO_PRESENCIAL,
  acoes: ACOES,
  registrarPresenca: { permitida: true },
  registrarFalta: { permitida: true },
};

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key, if-match',
};

export class ApiDaPresenca {
  readonly gravacoes: Gravacao[] = [];
  status = 201;
  recusa: object = {};
  semResposta = false;
  respostaDeSucesso: object = { id: SESSAO_PRESENCIAL.id, versaoDaSessao: 2 };

  async responder(route: Route): Promise<void> {
    const pedido = route.request();
    if (pedido.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CABECALHOS });
    this.registrarPedido(route);
    if (this.semResposta) return route.abort('failed');
    await route.fulfill(this.resposta());
  }

  private registrarPedido(route: Route): void {
    const pedido = route.request();
    this.gravacoes.push({
      caminho: new URL(pedido.url()).pathname,
      corpo: pedido.postDataJSON(),
      cabecalhos: pedido.headers(),
    });
  }

  private resposta() {
    const corpo = this.status === 201 ? this.respostaDeSucesso : this.recusa;
    return {
      status: this.status,
      headers: CABECALHOS,
      contentType:
        this.status === 201
          ? 'application/vnd.uniplus.sessao-da-banca-gravada.v1+json'
          : 'application/problem+json',
      body: JSON.stringify(corpo),
    };
  }
}

async function simularResumo(page: Page, comMotivos: boolean): Promise<void> {
  const chamadas = RESUMO.chamadas.map((chamada) => ({
    ...chamada,
    motivosDaFalta: comMotivos ? [{ id: 'm1', codigo: 'M1', descricao: 'Motivo de exemplo' }] : [],
  }));
  await page.route(/\/api\/.*\/resumo-das-sessoes(\?.*)?$/, (route) =>
    route.fulfill({
      headers: CABECALHOS,
      contentType: 'application/vnd.uniplus.resumo-das-sessoes-da-banca.v1+json',
      body: JSON.stringify({ chamadas }),
    }),
  );
}

export async function prepararPresenca(
  page: Page,
  sessao = SESSAO_COM_PRESENCA,
  comMotivos = true,
) {
  const servidor = new ServidorDasSessoes({ sessoes: [sessao] });
  const api = new ApiDaPresenca();
  await servidor.instalar(page);
  await simularResumo(page, comMotivos);
  await page.route(/\/api\/.*\/sessoes\/[^/]+\/presencas$/, (route) => api.responder(route));
  await page.goto(URL_DA_AGENDA);
  await expect(page.getByRole('heading', { name: `Sessões — ${BANCA.nome}` })).toBeVisible();
  return { api, servidor };
}

export async function abrirPresenca(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Registrar presença' }).click();
  await expect(page.getByRole('dialog', { name: 'Registrar presença' })).toBeVisible();
}

export const SEGUNDA_SESSAO_COM_PRESENCA: SessaoAgendadaDto = {
  ...SESSAO_COM_PRESENCA,
  id: '00000000-0000-4000-8000-00000000e102',
  versaoDaSessao: 3,
  participantes: [{ participacaoId: 'x4', convocacaoId: 'v4', numeroInscricao: '20270000789' }],
};

export async function prepararFaltas(page: Page): Promise<ApiDaPresenca> {
  const servidor = new ServidorDasSessoes({
    sessoes: [SESSAO_COM_PRESENCA, SEGUNDA_SESSAO_COM_PRESENCA],
  });
  const api = new ApiDaPresenca();
  api.respostaDeSucesso = [];
  await servidor.instalar(page);
  await simularResumo(page, true);
  await page.route(/\/api\/.*\/chamadas\/[^/]+\/presencas$/, (route) => api.responder(route));
  await page.goto(URL_DA_AGENDA);
  await expect(page.getByRole('heading', { name: `Sessões — ${BANCA.nome}` })).toBeVisible();
  return api;
}
