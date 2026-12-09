import type { Page } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { CORS_HEADERS, mockarProcesso, prepararARevisao } from './api-da-revisao';
import { responderCatalogos } from './responder';

async function prepararCatalogosDePublicacoes(page: Page): Promise<void> {
  await responderCatalogos(
    page,
    [
      ['selecao/campos-divulgacao', []],
      ['configuracao/tipos-de-fase', []],
    ],
    CORS_HEADERS,
  );
}

export async function abrirPublicacoes(
  page: Page,
  nomeDoProject: string,
  preparar?: () => Promise<void>,
): Promise<void> {
  await prepararARevisao(page, nomeDoProject);
  await prepararCatalogosDePublicacoes(page);
  await mockarProcesso(page, { status: 'publicado' });
  if (preparar) await preparar();
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/publicacoes`);
}
