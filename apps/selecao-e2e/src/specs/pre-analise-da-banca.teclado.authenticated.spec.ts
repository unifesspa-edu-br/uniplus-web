import { expect, test, type Locator, type Page } from '@playwright/test';
import { ITENS_DA_LISTA } from '../fixtures/pre-analise-da-banca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  abrirLista,
  botaoDeConcluir,
  botaoDeGravarPedido,
  botaoDeReenvio,
  campoDaExplicacao,
  campoDoMotivo,
  confirmacaoDaConclusao,
  dialogoDoReenvio,
  esperarCadastro,
  item,
} from '../support/tela-da-pre-analise';

async function teclarEm(page: Page, destino: Locator, tecla = 'Enter'): Promise<void> {
  await tabularAte(page, destino);
  await expect(destino).toBeFocused();
  await page.keyboard.press(tecla);
}

function temIndicacaoDeFoco(destino: Locator): Promise<boolean> {
  return destino.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return estilo.outlineStyle !== 'none' || estilo.boxShadow !== 'none';
  });
}

async function abrirPeloTeclado(page: Page): Promise<void> {
  await teclarEm(
    page,
    page.getByRole('link', { name: /^Abrir o cadastro da inscrição 2027000001,/ }),
  );
  await esperarCadastro(page);
}

test.describe('Pré-análise: uso só pelo teclado', () => {
  test('abre o cadastro, pede o reenvio, marca a lista e conclui', async ({ page }) => {
    const servidor = await abrirLista(page);
    await abrirPeloTeclado(page);

    await teclarEm(page, botaoDeReenvio(page));
    await tabularAte(page, campoDoMotivo(page));
    await page.keyboard.press('ArrowDown');
    await tabularAte(page, campoDaExplicacao(page));
    await page.keyboard.type('O arquivo está ilegível.');
    await teclarEm(page, botaoDeGravarPedido(page));
    await expect(dialogoDoReenvio(page)).toBeHidden();

    for (const { texto } of ITENS_DA_LISTA) {
      const atendido = item(page, texto).getByRole('radio', { name: 'Atendido', exact: true });
      await teclarEm(page, atendido, 'Space');
      await expect(atendido).toBeChecked();
    }
    await teclarEm(page, botaoDeConcluir(page));
    await teclarEm(page, confirmacaoDaConclusao(page).getByRole('button', { name: 'Concluir' }));

    await expect(
      page.locator('ui-alert').getByText('deixou de contar no seu limite'),
    ).toBeVisible();
    const [conclusao] = servidor.pedidos('POST', '/conclusoes');
    expect(conclusao.corpo).toMatchObject({
      pedidos: [{ exigenciaId: 'x1', motivoId: 'm1', explicacao: 'O arquivo está ilegível.' }],
    });
  });

  test('sem lista de conferência, conclui pelo teclado com foco visível', async ({ page }) => {
    const servidor = await abrirLista(page, { itens: [] });
    await abrirPeloTeclado(page);
    await expect(
      page.getByText('Análise sem lista de conferência.', { exact: true }),
    ).toBeVisible();

    const concluir = botaoDeConcluir(page);
    await tabularAte(page, concluir);
    await expect(concluir).toBeFocused();
    expect(await temIndicacaoDeFoco(concluir)).toBe(true);
    await page.keyboard.press('Enter');
    const confirmar = confirmacaoDaConclusao(page).getByRole('button', { name: 'Concluir' });
    await tabularAte(page, confirmar);
    await expect(confirmar).toBeFocused();
    expect(await temIndicacaoDeFoco(confirmar)).toBe(true);
    await page.keyboard.press('Enter');

    await expect(
      page.locator('ui-alert').getByText('deixou de contar no seu limite'),
    ).toBeVisible();
    const [conclusao] = servidor.pedidos('POST', '/conclusoes');
    expect(conclusao.corpo).toMatchObject({ marcacoes: [] });
  });

  test('o foco é visível e volta ao botão quando o pedido é fechado', async ({ page }) => {
    await abrirLista(page);
    await abrirPeloTeclado(page);
    await tabularAte(page, botaoDeReenvio(page));
    expect(await temIndicacaoDeFoco(botaoDeReenvio(page))).toBe(true);

    await page.keyboard.press('Enter');
    await expect(dialogoDoReenvio(page)).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(dialogoDoReenvio(page)).toBeHidden();
    await expect(botaoDeReenvio(page)).toBeFocused();
  });
});
