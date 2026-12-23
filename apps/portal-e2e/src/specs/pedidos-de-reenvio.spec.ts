import { expect, test, type Locator, type Page } from '@playwright/test';
import { botaoDeEnviar, escolherArquivoPeloTeclado } from '../support/envio-pelo-teclado';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  prepararAparelho,
} from '../support/formulario-da-convocacao-na-tela';
import {
  abrirPedidosDeReenvio,
  COMPROVANTE_DO_REENVIO,
  DOCUMENTO_DO_ITEM,
  EXPLICACAO,
} from '../support/pedidos-de-reenvio-simulados';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const AVISO_DA_PRORROGACAO =
  'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.';
const SEM_ARQUIVO_NOVO = 'Para reenviar, anexe um arquivo novo em pelo menos um item.';

test.use({ timezoneId: 'Asia/Tokyo' });

const titulo = (page: Page): Locator =>
  page.getByRole('heading', { level: 1, name: 'Itens para reenviar' });
const tituloDoItem = (page: Page): Locator => page.getByRole('heading', { level: 4 });
const atualizar = (page: Page): Locator =>
  page.getByRole('button', { name: 'Atualizar os prazos' });
const reenviar = (page: Page): Locator =>
  page.getByRole('button', { name: 'Reenviar os itens deste pedido' });
const anexadoENaoReenviado = (page: Page): Locator =>
  page.getByText('Arquivo anexado, mas ainda não reenviado', { exact: true });

async function anexarPeloTeclado(page: Page): Promise<void> {
  await escolherArquivoPeloTeclado(page, DOCUMENTO_DO_ITEM);
  await expect(anexadoENaoReenviado(page)).toBeVisible();
  await expect(reenviar(page)).not.toHaveAttribute('aria-disabled', 'true');
}

test('mostra o item pedido, o texto e o prazo no horário de Belém, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirPedidosDeReenvio(page);

  await expect(titulo(page)).toBeFocused();
  await expect(tituloDoItem(page)).toHaveText('Comprovante de residência');
  await expect(page.getByText(EXPLICACAO)).toBeVisible();
  await expect(page.getByText('Reenvie até 04/02/2027, 18:00, horário de Belém.')).toBeVisible();
  await expect(reenviar(page)).toHaveAccessibleDescription(SEM_ARQUIVO_NOVO);
  await expect(botaoDeEnviar(page, DOCUMENTO_DO_ITEM)).toHaveAccessibleDescription(EXPLICACAO);
  await conferirAcessibilidadeELargura(page);
});

test('atualiza o prazo só pelo teclado, sem perder o foco, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirPedidosDeReenvio(page);
  await expect(titulo(page)).toBeFocused();
  guardado.prorrogar();

  await avancarComTabAte(page, atualizar(page));
  await page.keyboard.press('Enter');

  await expect(page.locator('ui-regiao-de-aviso')).toHaveText(AVISO_DA_PRORROGACAO);
  await expect(atualizar(page)).toBeFocused();
});

test('anexa e reenvia o documento só pelo teclado, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirPedidosDeReenvio(page);
  await expect(titulo(page)).toBeFocused();

  await anexarPeloTeclado(page);
  await conferirAcessibilidadeELargura(page);
  await avancarComTabAte(page, reenviar(page));
  await page.keyboard.press('Enter');

  await expect(page.getByText('Itens recebidos', { exact: true })).toBeVisible();
  await expect(tituloDoItem(page)).toBeFocused();
  await expect(
    page.getByRole('link', { name: `Ver comprovante ${COMPROVANTE_DO_REENVIO}`, exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Reenviado em 03/02/2027, 12:05, horário de Belém.')).toBeVisible();
  await expect(botaoDeEnviar(page, DOCUMENTO_DO_ITEM)).toHaveCount(0);
  await expect(reenviar(page)).toHaveCount(0);
  await conferirAcessibilidadeELargura(page);
});

test('com o formulário mudado em outra aba, pede conferência e só reenvia de novo a pedido', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirPedidosDeReenvio(page);
  await anexarPeloTeclado(page);
  guardado.gravar({});

  await reenviar(page).click();

  await expect(page.locator('ptl-resultado-do-reenvio')).toBeFocused();
  await expect(page.locator('ptl-resultado-do-reenvio')).toContainText(
    'O formulário mudou em outra aba ou aparelho',
  );
  await expect(anexadoENaoReenviado(page)).toBeVisible();
  await expect(reenviar(page)).not.toHaveAttribute('aria-disabled', 'true');
  await conferirAcessibilidadeELargura(page);
  await reenviar(page).click();
  await expect(page.getByText('Itens recebidos', { exact: true })).toBeVisible();
});

test('sair com arquivo anexado e não reenviado pede confirmação', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 1280);
  await abrirPedidosDeReenvio(page);
  await anexarPeloTeclado(page);

  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Minhas inscrições' })
    .click();

  const dialogo = page.getByRole('dialog', { name: 'Sair sem reenviar?' });
  await expect(dialogo).toBeVisible();
  await conferirAcessibilidadeELargura(page);
  await dialogo.getByRole('button', { name: 'Continuar nesta página' }).click();
  await expect(anexadoENaoReenviado(page)).toBeVisible();
});

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  test(`o envio do documento cabe em 320 px e é legível no tema ${tema}`, async ({ page }) => {
    const preferencia = { tema, fonte: 'default' } as const;
    await instalarPreferencia(page, preferencia);
    await prepararAparelho(page, DURANTE_O_PRAZO);
    await abrirPedidosDeReenvio(page);
    await conferirPreferenciaAplicada(page, preferencia);

    await expect(botaoDeEnviar(page, DOCUMENTO_DO_ITEM)).toBeVisible();
    await conferirAcessibilidadeELargura(page);
    await anexarPeloTeclado(page);
    await conferirAcessibilidadeELargura(page);
  });
}
