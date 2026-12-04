import { elementosCobertos } from '@uniplus/shared-e2e';
import { expect, test, type Page } from '@playwright/test';
import { irParaCampi } from '../support/campi';

const JANELAS = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
];

async function conferirFoco(page: Page): Promise<void> {
  for (let indice = 0; indice < 40; indice++) {
    await page.keyboard.press('Tab');
    expect(await elementosCobertos(page, 'main.page', true), 'Foco coberto pelos botões').toEqual(
      [],
    );
  }
}

// O shell também apresenta o botão de acesso ao VLibras.
for (const janela of JANELAS) {
  test(`botões não cobrem o conteúdo em ${janela.width}px`, async ({ page }, info) => {
    await page.setViewportSize(janela);
    await irParaCampi(page);
    await page
      .locator('main.page')
      .evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'auto' }));
    await expect(page.getByRole('button', { name: 'Voltar ao topo do conteúdo' })).toBeVisible();
    expect(await elementosCobertos(page, 'main.page'), 'Elementos cobertos pelos botões').toEqual(
      [],
    );
    await page.screenshot({ path: info.outputPath(`${janela.width}-botoes.png`) });
    await conferirFoco(page);
  });
}
