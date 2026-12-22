import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { abrirVagas } from '../support/api-das-vagas';
import { conferirCaixaDaRecusa } from '../support/caixa-da-recusa-do-passo';

const NAO_GRAVADO =
  'A distribuição de vagas foi gravada. O preenchimento das vagas não foi gravado.';

function linhaDaCaixa(lugar: string, mensagem: string): string {
  return `${lugar}: ${mensagem} (código preenchimento_invalido)`;
}

/** A primeira causa abre com o que ficou e o que não ficou gravado. */
function primeiraLinhaDaCaixa(lugar: string, mensagem: string): string {
  return `${NAO_GRAVADO} ${linhaDaCaixa(lugar, mensagem)}`;
}

async function recusar(page: Page, info: TestInfo, field: string, message: string): Promise<void> {
  await recusarCausas(page, info, [{ field, message }]);
}

async function recusarCausas(
  page: Page,
  info: TestInfo,
  causas: readonly { field: string; message: string }[],
): Promise<void> {
  await abrirVagas(page, info, {
    status: 'rascunho',
    recusaDoPreenchimento: causas.map((causa) => ({ ...causa, code: 'preenchimento_invalido' })),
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
  const caixa = page.locator('.step-error');
  await expect(caixa.getByRole('listitem')).toHaveText([
    primeiraLinhaDaCaixa('Quadro de remanejamento, linha 2', mensagem),
  ]);
  await conferirCaixaDaRecusa(caixa);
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
  const caixa = page.locator('.step-error');
  await expect(caixa.getByRole('listitem')).toHaveText([
    primeiraLinhaDaCaixa('Ordem de ocupação, linha 2', mensagem),
  ]);
  await conferirCaixaDaRecusa(caixa);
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
  const caixa = page.locator('.step-error');
  await expect(caixa.getByRole('listitem')).toHaveText([
    primeiraLinhaDaCaixa('Regra de ocupação das vagas', mensagem),
  ]);
  await conferirCaixaDaRecusa(caixa);
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
});

test('lista na caixa do passo uma linha por causa, na ordem recebida', async ({ page }, info) => {
  await recusarCausas(page, info, [
    { field: 'quadroDeRemanejamento[1]', message: 'Destino recusado pela API.' },
    { field: 'ordemDeOcupacao[0]', message: 'Posição recusada pela API.' },
  ]);
  const caixa = page.locator('.step-error');

  await expect(caixa.getByRole('listitem')).toHaveText([
    primeiraLinhaDaCaixa('Quadro de remanejamento, linha 2', 'Destino recusado pela API.'),
    linhaDaCaixa('Ordem de ocupação, linha 1', 'Posição recusada pela API.'),
  ]);
  await conferirCaixaDaRecusa(caixa);
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
});
