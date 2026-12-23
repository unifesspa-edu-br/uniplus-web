import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  prepararAparelho,
} from '../support/formulario-da-convocacao-na-tela';
import {
  abrirPedidosDeReenvio,
  EXPLICACAO,
  prorrogado,
} from '../support/pedidos-de-reenvio-simulados';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const AVISO_DA_PRORROGACAO =
  'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.';

test.use({ timezoneId: 'Asia/Tokyo' });

const titulo = (page: Page): Locator =>
  page.getByRole('heading', { level: 1, name: 'Itens para reenviar' });
const atualizar = (page: Page): Locator =>
  page.getByRole('button', { name: 'Atualizar os prazos' });
const linkDoFormulario = (page: Page): Locator =>
  page.getByRole('link', { name: 'Abrir o formulário: Habilitação' });

test('mostra o item pedido, o texto e o prazo no horário de Belém, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirPedidosDeReenvio(page);

  await expect(titulo(page)).toBeFocused();
  await expect(page.getByRole('heading', { level: 4 })).toHaveText('Comprovante de residência');
  await expect(page.getByText(EXPLICACAO)).toBeVisible();
  await expect(page.getByText('Reenvie até 04/02/2027, 18:00, horário de Belém.')).toBeVisible();
  await conferirAcessibilidadeELargura(page);
});

test('atualiza o prazo e chega ao formulário só pelo teclado, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirPedidosDeReenvio(page);
  await expect(titulo(page)).toBeFocused();
  guardado.pedidos = prorrogado(guardado.pedidos);

  await avancarComTabAte(page, atualizar(page));
  await page.keyboard.press('Enter');

  await expect(page.locator('ui-regiao-de-aviso')).toHaveText(AVISO_DA_PRORROGACAO);
  await expect(atualizar(page)).toBeFocused();
  await avancarComTabAte(page, linkDoFormulario(page));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/formularios\/HABILITACAO$/);
});

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  test(`os pedidos cabem em 320 px e são legíveis no tema ${tema}`, async ({ page }) => {
    const preferencia = { tema, fonte: 'default' } as const;
    await instalarPreferencia(page, preferencia);
    await prepararAparelho(page, DURANTE_O_PRAZO);
    await abrirPedidosDeReenvio(page);
    await conferirPreferenciaAplicada(page, preferencia);

    await expect(linkDoFormulario(page)).toBeVisible();
    await conferirAcessibilidadeELargura(page);
  });
}
