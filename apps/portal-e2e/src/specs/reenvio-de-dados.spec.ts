import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  prepararAparelho,
} from '../support/formulario-da-convocacao-na-tela';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';
import {
  abrirPedidoDaRenda,
  EXPLICACAO_DA_RENDA,
  ITEM_DE_JOAO,
  RENDA_DE_JOAO,
  RENDA_DE_MARIA,
} from '../support/reenvio-de-dados-simulado';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const SEM_RESPOSTA_NOVA = 'Para reenviar, mude a resposta de pelo menos um item.';

test.use({ timezoneId: 'Asia/Tokyo' });

const campo = (page: Page, nome: string): Locator => page.getByLabel(nome, { exact: true });
const titulosDosItens = (page: Page): Locator => page.getByRole('heading', { level: 4 });
const reenviar = (page: Page): Locator =>
  page.getByRole('button', { name: 'Reenviar os itens deste pedido' });
const respondidaENaoReenviada = (page: Page): Locator =>
  page.getByText('Resposta nova, mas ainda não reenviada', { exact: true });

async function mudarARendaDeJoaoPeloTeclado(page: Page): Promise<void> {
  await avancarComTabAte(page, campo(page, RENDA_DE_JOAO));
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('2500');
  await expect(respondidaENaoReenviada(page)).toBeVisible();
}

test('mostra a resposta gravada de cada pessoa da família, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirPedidoDaRenda(page);

  await expect(campo(page, RENDA_DE_MARIA)).toHaveValue('1000');
  await expect(campo(page, RENDA_DE_JOAO)).toHaveValue('2000');
  await expect(campo(page, RENDA_DE_JOAO)).toHaveAccessibleDescription(EXPLICACAO_DA_RENDA);
  await expect(reenviar(page)).toHaveAccessibleDescription(SEM_RESPOSTA_NOVA);
  await conferirAcessibilidadeELargura(page);
});

test('muda e reenvia a resposta de uma pessoa só pelo teclado, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirPedidoDaRenda(page);
  await expect(campo(page, RENDA_DE_JOAO)).toBeVisible();

  await mudarARendaDeJoaoPeloTeclado(page);
  await expect(
    page.getByText(`Sem resposta nova, continuam abertos: ${RENDA_DE_MARIA}.`),
  ).toBeVisible();
  await conferirAcessibilidadeELargura(page);
  await avancarComTabAte(page, reenviar(page));
  await page.keyboard.press('Enter');

  await expect(page.getByText('Itens recebidos', { exact: true })).toBeVisible();
  await expect(titulosDosItens(page).nth(1)).toBeFocused();
  await expect(campo(page, RENDA_DE_JOAO)).toHaveCount(0);
  await expect(campo(page, RENDA_DE_MARIA)).toHaveValue('1000');
  expect(guardado.recebido).toEqual({ itens: [{ itemDoPedidoId: ITEM_DE_JOAO, resposta: 2500 }] });
  await conferirAcessibilidadeELargura(page);
});

test('com o formulário mudado em outra aba, conserva a resposta e só reenvia de novo a pedido', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirPedidoDaRenda(page);
  await campo(page, RENDA_DE_JOAO).fill('2500');
  guardado.gravar({});

  await reenviar(page).click();

  await expect(page.locator('ptl-resultado-do-reenvio')).toBeFocused();
  await expect(page.locator('ptl-resultado-do-reenvio')).toContainText(
    'O formulário mudou em outra aba ou aparelho',
  );
  await expect(campo(page, RENDA_DE_JOAO)).toHaveValue('2500');
  await expect(reenviar(page)).not.toHaveAttribute('aria-disabled', 'true');
  expect(guardado.recebido).toBeNull();
  await reenviar(page).click();
  await expect(page.getByText('Itens recebidos', { exact: true })).toBeVisible();
});

test('sair com resposta mudada e não reenviada pede confirmação', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 1280);
  await abrirPedidoDaRenda(page);
  await campo(page, RENDA_DE_JOAO).fill('2500');

  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Minhas inscrições' })
    .click();

  const dialogo = page.getByRole('dialog', { name: 'Sair sem reenviar?' });
  await expect(dialogo).toBeVisible();
  await conferirAcessibilidadeELargura(page);
  await dialogo.getByRole('button', { name: 'Continuar nesta página' }).click();
  await expect(campo(page, RENDA_DE_JOAO)).toHaveValue('2500');
});

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  test(`o campo do dado cabe em 320 px e é legível no tema ${tema}`, async ({ page }) => {
    const preferencia = { tema, fonte: 'default' } as const;
    await instalarPreferencia(page, preferencia);
    await prepararAparelho(page, DURANTE_O_PRAZO);
    await abrirPedidoDaRenda(page);
    await conferirPreferenciaAplicada(page, preferencia);

    await campo(page, RENDA_DE_JOAO).fill('2500');

    await expect(respondidaENaoReenviada(page)).toBeVisible();
    await conferirAcessibilidadeELargura(page);
  });
}
