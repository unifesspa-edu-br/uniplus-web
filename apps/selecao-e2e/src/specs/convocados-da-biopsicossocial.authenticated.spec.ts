import { expect, test, type Page } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import {
  ROTA_DOS_CONVOCADOS,
  servidorDosConvocados,
  simularOsConvocados,
  type ServidorDosConvocados,
} from '../support/api-dos-convocados';
import { isolarDaApi } from '../support/isolar-da-api';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';

/** Quem integra a banca consulta os convocados; a API é simulada. */

const TOTAL = '2 pessoas convocadas para a avaliação nesta chamada.';

async function abrir(page: Page, servidor: ServidorDosConvocados): Promise<void> {
  await simularOsConvocados(page, servidor);
  await page.goto(ROTA_DOS_CONVOCADOS);
  await expect(page.getByText(TOTAL)).toBeVisible();
}

test.describe('Convocados para a avaliação biopsicossocial', () => {
  test('mostra os avisos, os totais e a lista sem ação sobre a pessoa', async ({ page }) => {
    await abrir(page, servidorDosConvocados());

    await expect(page.getByText('O acesso a esta lista fica registrado.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Deficiência física 0/ })).toBeVisible();
    await expect(page.getByRole('cell', { name: /Deficiência auditiva/ })).toBeVisible();
    await expect(page.locator('tbody').locator('a, button, input')).toHaveCount(0);
    await conferirAcessibilidadeDaTela(page);
  });

  test('a busca e a deficiência vão no corpo do pedido, e nunca no endereço', async ({ page }) => {
    const servidor = servidorDosConvocados();
    await abrir(page, servidor);

    await page.getByRole('button', { name: /Deficiência auditiva 1/ }).click();
    await page.getByRole('searchbox', { name: /Buscar por nome/ }).fill('ágata');

    // A deficiência sozinha já deixa uma pessoa: a espera é pela consulta que leva a busca.
    const comABusca = { busca: 'ágata', tipoDeDeficiencia: 'DEFICIENCIA_AUDITIVA' };
    await expect.poll(() => servidor.consultas.at(-1)?.corpo).toEqual(comABusca);
    await expect(page.getByText('1 pessoa encontrada.')).toBeVisible();
    expect(decodeURIComponent(servidor.consultas.at(-1)?.url ?? '')).not.toContain('ágata');
    expect(decodeURIComponent(page.url())).not.toContain('ágata');
  });

  test('próximo e anterior repetem o corpo da consulta', async ({ page }) => {
    const servidor = servidorDosConvocados();
    await abrir(page, servidor);

    await page.getByRole('button', { name: 'Próximo' }).click();
    await expect(page.getByText('Sem nome na inscrição')).toHaveCount(1);
    await expect(page.getByText('Nenhuma informada')).toHaveCount(1);
    await page.getByRole('button', { name: 'Anterior' }).click();

    await expect(page.getByRole('cell', { name: 'Ágata Exemplo da Silva' })).toBeVisible();
    expect(servidor.consultas.map(({ corpo }) => corpo)).toEqual([{}, {}, {}]);
  });

  test('sem a permissão, o endereço leva ao acesso negado', async ({ page }) => {
    await isolarDaApi(page);
    await mockPermissoesEfetivas(page, ['selecao:bancas:consultar']);

    await page.goto(ROTA_DOS_CONVOCADOS);

    await expect(page).toHaveURL(/\/acesso-negado/);
  });
});
