import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { DETALHE, ServidorDoJulgamento } from '../support/api-do-julgamento-de-recurso';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';

async function abrir(page: Page, servidor: ServidorDoJulgamento): Promise<void> {
  servidor.individual = true;
  await servidor.instalar(page);
  await page.goto(DETALHE);
  await expect(page.getByRole('heading', { name: 'Atribuição do recurso' })).toBeVisible();
}

async function propor(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Registrar proposta' }).click();
  await expect(page.getByRole('heading', { name: 'Registrar decisão do recurso' })).toBeVisible();
}

async function preencherDecisao(page: Page): Promise<void> {
  await page.getByLabel('Motivo', { exact: true }).selectOption('motivo');
  await page.getByLabel('Justificativa', { exact: true }).fill('A nota foi conferida.');
}

async function chegarComTab(page: Page, destino: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    if (await destino.evaluate((elemento) => elemento === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Não foi possível alcançar o controle pelo teclado.');
}

test('assume, registra proposta e decide sem votação', async ({ page }) => {
  const servidor = new ServidorDoJulgamento();
  await abrir(page, servidor);
  await page.getByRole('button', { name: 'Assumir', exact: true }).click();
  await propor(page);
  await preencherDecisao(page);
  await expect(page.getByText('Sentido: Desfavorável')).toBeVisible();
  await page.getByRole('button', { name: 'Registrar decisão' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar decisão' }).click();
  await expect(page.getByRole('heading', { name: 'Decisão do recurso' })).toBeVisible();
  await expect(page.getByText(/votos|quórum|desempate|devolução|encerramento/i)).toHaveCount(0);
});

test('avisa que os itens não acompanham uma decisão favorável', async ({ page }) => {
  const servidor = new ServidorDoJulgamento();
  servidor.situacaoDaAtribuicao = 'COM_VOCE';
  await abrir(page, servidor);
  await propor(page);
  await preencherDecisao(page);
  await page.getByLabel('Item do edital').fill('Item 1');
  await page.getByRole('button', { name: 'Acrescentar item' }).click();
  await page.getByLabel('Motivo', { exact: true }).selectOption('favoravel');
  await expect(
    page.getByRole('status').filter({ hasText: 'Os itens do edital informados' }),
  ).toHaveText(
    'Os itens do edital informados não serão enviados: só acompanham decisão desfavorável.',
  );
});

test('não mostra ações ou conteúdo para outra pessoa', async ({ page }) => {
  const servidor = new ServidorDoJulgamento();
  servidor.preside = false;
  servidor.situacaoDaAtribuicao = 'COM_OUTRA_PESSOA';
  await abrir(page, servidor);
  await expect(page.getByRole('heading', { name: 'Conteúdo do recurso' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /Registrar proposta|Registrar decisão/ }),
  ).toHaveCount(0);
});

test('presidência passa a outra pessoa com justificativa obrigatória', async ({ page }) => {
  const servidor = new ServidorDoJulgamento();
  servidor.situacaoDaAtribuicao = 'COM_VOCE';
  await abrir(page, servidor);
  await page.getByRole('button', { name: 'Passar a outra pessoa' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Pessoa que vai receber').selectOption('pessoa');
  await dialogo.getByRole('button', { name: 'Confirmar atribuição' }).click();
  await expect(dialogo.getByText(/justificativa/i).last()).toBeVisible();
  await dialogo.getByLabel('Justificativa').fill('A pessoa dará continuidade ao trabalho.');
  await dialogo.getByRole('button', { name: 'Confirmar atribuição' }).click();
  await expect(dialogo).toHaveCount(0);
  expect(servidor.situacaoDaAtribuicao).toBe('COM_OUTRA_PESSOA');
});

test('presidência atribui quando ninguém pode assumir', async ({ page }) => {
  const servidor = new ServidorDoJulgamento();
  servidor.podeAssumir = false;
  await abrir(page, servidor);
  await expect(page.getByRole('button', { name: 'Assumir', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Passar a outra pessoa' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Pessoa que vai receber').selectOption('pessoa');
  await dialogo.getByLabel('Justificativa').fill('A pessoa dará continuidade ao trabalho.');
  await dialogo.getByRole('button', { name: 'Confirmar atribuição' }).click();
  await expect(dialogo).toHaveCount(0);
});

test('mantém o texto ao mudar a atribuição durante a decisão', async ({ page }) => {
  const servidor = new ServidorDoJulgamento();
  servidor.situacaoDaAtribuicao = 'COM_VOCE';
  servidor.recusarDecisao = true;
  await abrir(page, servidor);
  await propor(page);
  await preencherDecisao(page);
  await page.getByRole('button', { name: 'Registrar decisão' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar decisão' }).click();
  await expect(page.getByText('A atribuição mudou.')).toBeVisible();
  await expect(page.getByText('A nota foi conferida.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar decisão' })).toHaveCount(0);
});

test('mantém a justificativa quando a atribuição muda ao passar o recurso', async ({ page }) => {
  const servidor = new ServidorDoJulgamento();
  servidor.situacaoDaAtribuicao = 'COM_VOCE';
  servidor.recusarAtribuicao = true;
  await abrir(page, servidor);
  await page.getByRole('button', { name: 'Passar a outra pessoa' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Pessoa que vai receber').selectOption('pessoa');
  await dialogo.getByLabel('Justificativa').fill('A pessoa dará continuidade ao trabalho.');
  await dialogo.getByRole('button', { name: 'Confirmar atribuição' }).click();
  await expect(dialogo.getByText('A atribuição mudou.')).toBeVisible();
  await expect(dialogo.getByLabel('Justificativa')).toHaveValue(
    'A pessoa dará continuidade ao trabalho.',
  );
  expect(servidor.situacaoDaAtribuicao).toBe('COM_OUTRA_PESSOA');
});

for (const largura of [1280, 320]) {
  test(`teclado, largura ${largura} e acessibilidade`, async ({ page }) => {
    const servidor = new ServidorDoJulgamento();
    servidor.situacaoDaAtribuicao = 'COM_VOCE';
    await page.setViewportSize({ width: largura, height: 720 });
    await abrir(page, servidor);
    const botao = page.getByRole('button', { name: 'Registrar proposta' });
    await chegarComTab(page, botao);
    await expect(botao).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Registrar decisão do recurso' })).toBeVisible();
    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });
}
