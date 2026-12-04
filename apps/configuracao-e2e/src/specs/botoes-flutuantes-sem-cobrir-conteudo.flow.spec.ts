import { elementosCobertos } from '@uniplus/shared-e2e';
import { expect, test, type Page } from '@playwright/test';
import { irParaCampi } from '../support/campi';
import { abrirModalidadeRecusada } from '../support/modalidade-recusa-flutuantes';

const JANELAS = [
  { width: 320, height: 720 },
  { width: 768, height: 1024 },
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
    await expect(page.locator('[vw-access-button]')).toBeVisible();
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

for (const janela of JANELAS) {
  test(`formulário e recusa sem cobertura em ${janela.width}px`, async ({ page }, info) => {
    await page.setViewportSize(janela);
    await abrirModalidadeRecusada(page);
    await expect(page.locator('[vw-access-button]')).toBeVisible();
    const recusa = page.locator('#cfg-mod-nome-erro');
    await recusa.scrollIntoViewIfNeeded();
    await expect(recusa).toContainText('uniplus.configuracao.modalidade.nome_ja_existe');
    expect(await elementosCobertos(page, 'main.page')).toEqual([]);
    await page.screenshot({ path: info.outputPath(`${janela.width}-recusa.png`) });
    await page.locator('main.page').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect(page.getByRole('button', { name: 'Criar modalidade' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Voltar ao topo do conteúdo' })).toBeVisible();
    expect(await elementosCobertos(page, 'main.page')).toEqual([]);
    await page.screenshot({ path: info.outputPath(`${janela.width}-formulario.png`) });
  });
}
