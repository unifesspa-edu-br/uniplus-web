import { expect, test } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { abrirLista, conferirLista } from '../support/lista-de-rascunhos';
import { NOME, prepararRascunho } from '../support/api-do-rascunho-acessivel';
import { medirTransbordoHorizontal } from '../support/rolagem-do-editor';

test('lista, rascunho e publicação mantêm os controles visíveis a 200% @ds', async ({
  page,
}, info) => {
  await prepararRascunho(page, info.project.name);
  await page.setViewportSize({ width: 640, height: 450 });
  await abrirLista(page);
  await page.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
  await conferirLista(page);
  let medida = await medirTransbordoHorizontal(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.areaDeTrabalho).toBeLessThanOrEqual(1);
  await page.getByRole('link', { name: NOME }).click();
  await expect(page).toHaveURL(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  await expect(page.getByRole('heading', { name: 'Configuração', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Publicação', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Atualizar checklist' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publicar', exact: true })).toBeVisible();
  medida = await medirTransbordoHorizontal(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.areaDeTrabalho).toBeLessThanOrEqual(1);
});
