import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { abrirVagas } from '../support/api-das-vagas';

async function recusar(page: Page, info: TestInfo, field: string, message: string): Promise<void> {
  await abrirVagas(page, info, {
    status: 'rascunho',
    recusaDoPreenchimento: [{ field, code: 'preenchimento_invalido', message }],
  });
  await page.getByRole('button', { name: 'Gravar e avançar' }).click();
  const resposta = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.endsWith('/preenchimento-das-vagas') &&
      r.request().method() === 'PUT' &&
      r.status() === 422,
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Gravar quadro de vagas' }).click();
  await resposta;
}

test('mostra a recusa na linha do quadro', async ({ page }, info) => {
  const mensagem = 'Destino da modalidade LB_PPI recusado pela API.';
  await recusar(page, info, 'quadroDeRemanejamento[1]', mensagem);
  const linha = page
    .getByRole('table', { name: 'Quadro de remanejamento' })
    .locator('tbody tr')
    .nth(1);
  const recusa = linha.getByText(mensagem, { exact: true });
  await expect(recusa).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: mensagem })).toBeVisible();
  const alertas = page.getByRole('group', { name: 'Preenchimento das vagas' }).getByRole('alert');
  await expect(alertas.filter({ hasText: mensagem })).toHaveCount(
    await linha.getByRole('alert').filter({ hasText: mensagem }).count(),
  );
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
});

test('mostra a recusa na linha da ordem', async ({ page }, info) => {
  const mensagem = 'Posição de LB_PPI na ordem de ocupação recusada pela API.';
  await recusar(page, info, 'ordemDeOcupacao[1]', mensagem);
  const linha = page.locator('sel-ordem-de-ocupacao > ol > li').nth(1);
  const recusa = linha.getByText(mensagem, { exact: true });
  await expect(recusa).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: mensagem })).toBeVisible();
  const alertas = page.getByRole('group', { name: 'Preenchimento das vagas' }).getByRole('alert');
  await expect(alertas.filter({ hasText: mensagem })).toHaveCount(
    await linha.getByRole('alert').filter({ hasText: mensagem }).count(),
  );
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
});

test('mostra a recusa junto à regra de ocupação', async ({ page }, info) => {
  const mensagem = 'Regra de ocupação recusada pela API.';
  await recusar(page, info, 'regraDeOcupacao', mensagem);
  const grupo = page.getByRole('region', { name: 'Regra de ocupação das vagas' });
  const recusa = grupo.getByText(mensagem, { exact: true });
  await expect(recusa).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: mensagem })).toBeVisible();
  const alertas = page.getByRole('group', { name: 'Preenchimento das vagas' }).getByRole('alert');
  await expect(alertas.filter({ hasText: mensagem })).toHaveCount(
    await grupo.getByRole('alert').filter({ hasText: mensagem }).count(),
  );
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
});
