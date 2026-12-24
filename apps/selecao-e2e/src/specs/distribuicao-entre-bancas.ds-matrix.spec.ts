import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirADistribuicao,
  botaoDoModo,
  janelaDoModo,
  painelDoModo,
  servidorDoModo,
} from '../support/api-do-modo-de-distribuicao';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

test.describe('Modo de distribuição das pessoas entre as bancas — matriz DS @ds', () => {
  test('painel e confirmação cumprem axe, reflow e ordem de foco pelo teclado', async ({
    page,
  }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    await abrirADistribuicao(page, servidorDoModo());
    await expect(painelDoModo(page)).toContainText('ainda não definido pela unidade');
    await conferirAcessibilidadeDaTela(page);

    await botaoDoModo(page).press('Enter');
    await expect(janelaDoModo(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
    await passarPeloCorpoQueRola(page);
    await page.keyboard.press('Tab');
    await expect(janelaDoModo(page).getByRole('radio', { name: 'Automática' })).toBeFocused();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await expect(janelaDoModo(page).getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(janelaDoModo(page).getByRole('button', { name: 'Confirmar' })).toBeFocused();
    await expect(janelaDoModo(page)).toContainText('são distribuídas em até 1 hora');
    await conferirAcessibilidadeDaTela(page);

    // Com o ponteiro, a pessoa clica no círculo desenhado ou no texto da opção.
    await opcaoDesenhada(page, 'Manual').locator('.radio__dot').click();
    await expect(janelaDoModo(page).getByRole('radio', { name: 'Manual' })).toBeChecked();
    await opcaoDesenhada(page, 'Automática').getByText('Automática').click();
    await expect(janelaDoModo(page).getByRole('radio', { name: 'Automática' })).toBeChecked();

    await page.keyboard.press('Escape');
    await expect(botaoDoModo(page)).toBeFocused();
  });
});

/** Quando o corpo da janela rola, ele é a primeira parada do teclado, antes das opções. */
async function passarPeloCorpoQueRola(page: Page): Promise<void> {
  const corpo = janelaDoModo(page).locator('.uni-dialog__body');
  if ((await corpo.getAttribute('tabindex')) === '0') await page.keyboard.press('Tab');
}

function opcaoDesenhada(page: Page, rotulo: string): Locator {
  return janelaDoModo(page).locator('label.radio').filter({ hasText: rotulo });
}
