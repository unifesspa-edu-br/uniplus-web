import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { previstosDoProcesso } from '../fixtures/publicacoes-da-fase';
import { CORS_HEADERS } from '../support/api-da-revisao';
import { PublicacoesSimuladas } from '../support/api-das-publicacoes-da-fase';
import { arquivoPdf, conferirArquivosVerificados } from '../support/envio-de-arquivos-na-tela';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { responder } from '../support/responder';

async function simularAviso(page: Page, inicioDaFase: string | null, aviso: string | null) {
  const previstos = previstosDoProcesso(null);
  const fases = previstos.fases.map((fase, indice) => ({
    ...fase,
    inicioDaFase,
    produtos: fase.produtos.map((produto, posicao) =>
      indice === 0 && posicao === 0 ? { ...produto, avisoAntesDePublicar: aviso } : produto,
    ),
  }));
  await responder(page, /\/produtos-previstos$/, { ...previstos, fases }, CORS_HEADERS);
}

async function prepararPublicacao(
  page: Page,
  aviso?: string | null,
): Promise<PublicacoesSimuladas> {
  const api = new PublicacoesSimuladas(['selecao:documentos-da-fase:publicar']);
  api.inicioDaFase = '2099-02-10T12:00:00Z';
  await api.instalar(page);
  if (aviso !== undefined) await simularAviso(page, api.inicioDaFase, aviso);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/publicacoes`);
  if (aviso) {
    const destaque = page
      .locator('tr')
      .filter({ hasText: 'Resultado da inscrição' })
      .locator('ui-alert');
    await expect(destaque).toContainText(aviso);
    await expect(destaque.locator('.alert__title')).toHaveText('Aviso');
    expect((await runAxeWcagAA(page)).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.getByRole('button', { name: 'Publicar Resultado da inscrição' }).click();
  await page.locator('#pub-assinante').fill('Pró-reitoria de Ensino');
  await page.locator('#pub-principal').setInputFiles(arquivoPdf('resultado-ficticio.pdf'));
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await marcarOpcao(page, page.locator('#pub-politica'));
  await page.locator('button[form="pub-form"]').click();
  return api;
}

async function publicarPeloTeclado(page: Page, api: PublicacoesSimuladas): Promise<void> {
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  const confirmacao = dialogo.getByRole('checkbox', {
    name: 'Quero publicar antes da data prevista',
  });
  const rotulo = dialogo
    .locator('label')
    .filter({ hasText: 'Quero publicar antes da data prevista' });
  const publicar = dialogo.getByRole('button', { name: 'Publicar', exact: true });
  await rotulo.scrollIntoViewIfNeeded();
  await expect(rotulo).toBeInViewport({ ratio: 1 });
  await confirmacao.focus();
  await page.keyboard.press('Space');
  await expect(confirmacao).toBeChecked();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(publicar).toBeFocused();
  await expect(publicar).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Enter');
  await expect.poll(() => api.pedidos.length).toBe(1);
}

test('publica resultado antes da data após confirmação expressa', async ({ page }) => {
  const api = await prepararPublicacao(page);
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  const confirmacao = dialogo.getByRole('checkbox', {
    name: 'Quero publicar antes da data prevista',
  });
  await expect(dialogo.getByText(/A fase começa em/)).toBeVisible();
  await dialogo.getByRole('button', { name: 'Publicar' }).click();
  await expect(confirmacao).toBeFocused();
  await expect(
    dialogo.getByText('Confirme que quer publicar antes da data prevista.'),
  ).toBeVisible();
  expect(api.pedidos).toHaveLength(0);
  await page.keyboard.press('Space');
  await expect(confirmacao).toBeChecked();
  await dialogo.getByRole('button', { name: 'Publicar' }).click();
  await expect.poll(() => api.pedidos.length).toBe(1);
});

test('mostra o aviso e permite publicar pelo teclado em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const aviso = 'Confira as condições antes de publicar este resultado.';
  const api = await prepararPublicacao(page, aviso);
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  const destaque = dialogo.locator('#pub-aviso-antes-de-publicar');
  await expect(destaque).toContainText(aviso);
  await expect(destaque.locator('.alert__title')).toHaveText('Aviso');
  expect(
    await destaque.evaluate((elemento) => {
      const botao = document.querySelector('[data-testid="confirm-dialog-confirm"]');
      return (
        botao !== null &&
        !!(elemento.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    }),
  ).toBe(true);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await publicarPeloTeclado(page, api);
});

test('permite alcançar a confirmação e publicar com ampliação de 200%', async ({ page }) => {
  const aviso = 'Confira as condições antes de publicar este resultado.';
  const api = await prepararPublicacao(page, aviso);
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  await expect(dialogo).toBeVisible();
  // O zoom de 200% em 1280 × 900 deixa 640 × 450 para a página; o zoom do CSS dobraria também a altura máxima do diálogo.
  await page.setViewportSize({ width: 640, height: 450 });
  for (const texto of [dialogo.getByText(/A fase começa em/), dialogo.getByText(aviso)]) {
    await texto.scrollIntoViewIfNeeded();
    await expect(texto).toBeInViewport({ ratio: 1 });
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
  expect(await dialogo.evaluate((elemento) => elemento.scrollWidth <= elemento.clientWidth)).toBe(
    true,
  );
  await publicarPeloTeclado(page, api);
});

test('não reserva espaço para aviso nulo no item nem na confirmação', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await prepararPublicacao(page, null);
  const item = page.locator('tr').filter({ hasText: 'Resultado da inscrição' });
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  await expect(
    dialogo.getByRole('checkbox', { name: 'Quero publicar antes da data prevista' }),
  ).toBeVisible();
  await expect(item.locator('ui-alert')).toHaveCount(0);
  await expect(dialogo.locator('#pub-aviso-antes-de-publicar')).toHaveCount(0);
});

test('cancela a publicação antecipada com Escape e devolve o foco', async ({ page }) => {
  const api = await prepararPublicacao(page);
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  const acionador = page.locator('button[form="pub-form"]');
  const gaveta = page.locator('dialog').filter({ has: acionador });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByText(/A fase começa em/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(gaveta).toBeVisible();
  await expect(acionador).toBeVisible();
  await expect(acionador).toBeFocused();
  expect(api.pedidos).toHaveLength(0);
});
