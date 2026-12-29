import { expect, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import type { AtoDoProcessoDto } from '@uniplus/shared-data/selecao';

import { PREVISTOS_DO_PROCESSO, PROCESSO_ID } from '../fixtures/processo-da-revisao';
import {
  atoPublicado,
  previstosDoProcesso,
  PROCESSO_NA_LISTA,
  TIPOS_DE_FASE,
  NOME_DO_EDITAL,
} from '../fixtures/publicacoes-da-fase';
import { CORS_HEADERS, mockarProcesso, mockarTiposAto } from './api-da-revisao';
import { EnvioDeAnexosMockado } from './envio-de-anexos';
import { isolarDaApi } from './isolar-da-api';
import { keycloakLogin } from './keycloak-login';
import { identificadoresDe } from './medicoes-do-passo';
import { responder, responderCatalogos } from './responder';

const ROTA_DO_PROCESSO = `/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const ROTA_DA_LISTA = /\/api\/selecao\/processos-seletivos(\?.*)?$/;
const ROTA_DOS_PREVISTOS = new RegExp(`${ROTA_DO_PROCESSO}/produtos-previstos$`);
const ROTA_DOS_ATOS = new RegExp(`${ROTA_DO_PROCESSO}/atos$`);
const ROTA_DA_PUBLICACAO = new RegExp(`${ROTA_DO_PROCESSO}/produtos-previstos/[^/]+/publicacoes$`);

const CORS_DO_COMANDO = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
};

const ID_DO_ATO_NOVO = '01960000-0000-7000-0000-0000000000d1';

export type LeituraDasPublicacoes = 'produtos-previstos' | 'atos';

/**
 * A API das publicações de um processo publicado, simulada. O item publicado pela tela passa a
 * constar como publicado nas leituras seguintes.
 */
export class PublicacoesSimuladas {
  readonly envios = new EnvioDeAnexosMockado();
  /** O corpo de cada pedido de publicação recebido. */
  readonly pedidos: unknown[] = [];
  semDocumentos = false;
  inicioDaFase: string | null = null;
  private atoNovo: AtoDoProcessoDto | null = null;

  constructor(private readonly permissoes: readonly string[]) {}

  async instalar(page: Page): Promise<void> {
    await isolarDaApi(page);
    await this.simularCatalogos(page);
    await mockarProcesso(page, { status: 'publicado' });
    await this.envios.instalar(page);
    await this.simularLeituras(page);
    await page.route(ROTA_DA_PUBLICACAO, (route) => this.publicar(route));
    // Depois dos catálogos, para nenhuma simulação deles trocar as permissões do cenário.
    await mockPermissoesEfetivas(page, this.permissoes);
  }

  private async simularCatalogos(page: Page): Promise<void> {
    await mockarTiposAto(page);
    const catalogos = [
      ['selecao/campos-divulgacao', []],
      ['configuracao/tipos-de-fase', TIPOS_DE_FASE],
    ] as const;
    await responderCatalogos(page, catalogos, CORS_HEADERS);
  }

  private async simularLeituras(page: Page): Promise<void> {
    await responder(page, ROTA_DA_LISTA, [PROCESSO_NA_LISTA], CORS_HEADERS);
    await responder(page, ROTA_DOS_PREVISTOS, () => this.previstos(), CORS_HEADERS);
    await responder(page, ROTA_DOS_ATOS, () => this.atos(), CORS_HEADERS);
  }

  private previstos() {
    if (this.semDocumentos) return PREVISTOS_DO_PROCESSO;
    const previstos = previstosDoProcesso(this.atoNovo);
    return {
      ...previstos,
      fases: previstos.fases.map((fase) => ({ ...fase, inicioDaFase: this.inicioDaFase })),
    };
  }

  private atos(): readonly AtoDoProcessoDto[] {
    if (this.semDocumentos) return [];
    const edital = atoPublicado('01960000-0000-7000-0000-0000000000d0', NOME_DO_EDITAL);
    return this.atoNovo === null ? [edital] : [this.atoNovo, edital];
  }

  private async publicar(route: Route): Promise<void> {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_DO_COMANDO });
      return;
    }
    this.pedidos.push(route.request().postDataJSON());
    this.atoNovo = atoPublicado(ID_DO_ATO_NOVO, 'resultado-publicado-agora.pdf');
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      headers: CORS_DO_COMANDO,
      body: JSON.stringify({ atoId: ID_DO_ATO_NOVO }),
    });
  }
}

function corpoDaRecusa(motivo: string) {
  return {
    type: 'about:blank',
    title: 'Impedido de atuar no processo seletivo',
    status: 403,
    code: 'uniplus.auth.impedido_por_inscricao_no_processo',
    detail: motivo,
    traceId: '00-publicacoes-da-fase-01',
  };
}

async function recusar(route: Route, motivo: string): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return;
  }
  await route.fulfill({
    status: 403,
    contentType: 'application/problem+json',
    headers: CORS_HEADERS,
    body: JSON.stringify(corpoDaRecusa(motivo)),
  });
}

/** A recusa da API a quem tem inscrição no processo. Instale depois das demais simulações. */
export async function recusarPorInscricao(
  page: Page,
  leitura: LeituraDasPublicacoes,
  motivo: string,
): Promise<void> {
  const rota = new RegExp(`${ROTA_DO_PROCESSO}/${leitura}$`);
  await page.route(rota, (route) => recusar(route, motivo));
}

export async function entrarEAbrir(page: Page, rota: string): Promise<void> {
  await page.goto('/dashboard');
  await keycloakLogin(page, 'admin', SENHA_DAS_PERSONAS);
  await page.goto(rota);
  // A aplicação abre de novo e confere a sessão: com a máquina carregada, passa dos 5 s da asserção.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
}

/** As áreas da tela cujo conteúdo passa da largura, mesmo quando o excesso é cortado. */
async function areasComTransbordo(page: Page): Promise<string[]> {
  return page
    .locator('html, main.page, sel-publicacoes-do-processo, .panel, .table-responsive')
    .evaluateAll((areas) =>
      areas
        .filter((area) => area.scrollWidth - area.clientWidth > 1)
        .map((area) => `${area.tagName} ${area.className}`),
    );
}

async function conferirNaLarguraAtual(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  await expect.poll(() => areasComTransbordo(page)).toEqual([]);
}

/**
 * Acessibilidade e largura no tamanho inicial do navegador, em 320 px e em 640 px, que é a largura
 * de uma tela de 1280 px com zoom de 200%.
 */
export async function conferirTelaEmCadaLargura(page: Page): Promise<void> {
  await conferirNaLarguraAtual(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await conferirNaLarguraAtual(page);
  await page.setViewportSize({ width: 640, height: 450 });
  await conferirNaLarguraAtual(page);
}
