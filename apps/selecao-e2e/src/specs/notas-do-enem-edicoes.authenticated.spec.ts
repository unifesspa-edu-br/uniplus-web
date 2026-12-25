import { expect, test } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { CAPACIDADES_PADRAO, simularApi } from '../fixtures/notas-do-enem';
import {
  abrir,
  cartaoDeEnvio,
  cartaoDeImportacao,
  identificadoresDe,
} from '../support/passos-da-tela-de-notas-do-enem';

test('a banca encontra as edições nos dois seletores pela consulta das edições', async ({
  page,
}) => {
  const registro = await simularApi(page, {
    permissoes: [
      'selecao:envios-inep:consultar',
      'selecao:envios-inep:gerar',
      'selecao:notas-enem:importar',
    ],
  });
  await abrir(page);
  for (const cartao of [cartaoDeEnvio(page), cartaoDeImportacao(page)]) {
    const opcoes = cartao.getByLabel('Edição do ENEM').locator('option');
    await expect(opcoes.filter({ hasText: '2024' })).toHaveCount(1);
    await expect(opcoes.filter({ hasText: '2025' })).toHaveCount(1);
  }
  expect(registro.consultasDeEdicoes).toHaveLength(1);
});

test('sem consulta dos envios a banca recebe orientação e não consulta edições', async ({
  page,
}) => {
  const registro = await simularApi(page, {
    capacidades: { ...CAPACIDADES_PADRAO, consultarEnviosDoInep: false },
    permissoes: ['selecao:envios-inep:gerar', 'selecao:notas-enem:importar'],
  });
  await abrir(page);
  await expect(
    page.getByRole('heading', { name: 'Sem acesso às edições do ENEM neste processo' }),
  ).toBeVisible();
  await expect(
    page.getByRole('paragraph').filter({ hasText: /Intercâmbio de dados com o INEP/ }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Enviar CPFs ao INEP' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Importar o retorno do INEP' })).toHaveCount(0);
  expect(registro.consultasDeEdicoes).toHaveLength(0);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
});

test('a lista vazia informa que o processo não declara edições', async ({ page }) => {
  await simularApi(page, { edicoes: [] });
  await abrir(page);
  await expect(
    page.getByRole('heading', { name: 'O processo não declara edições do ENEM' }),
  ).toBeVisible();
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
});
