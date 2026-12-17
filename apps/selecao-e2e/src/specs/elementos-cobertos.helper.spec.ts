import { elementosCobertos, elementosNaAlturaDosBotoes } from '@uniplus/shared-e2e';
import { expect, test, type Page } from '@playwright/test';

async function apresentarConteudo(page: Page, conteudo: string): Promise<void> {
  await page.setContent(`
    <style>
      body { margin: 0; font: 20px Arial; }
      [vw-access-button] { position: fixed; left: 270px; top: 340px; width: 40px; height: 40px; }
      .alvo { position: absolute; left: 270px; top: 340px; margin: 0; white-space: nowrap; }
      .distante { left: 20px; }
      .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden;
        clip: rect(0, 0, 0, 0); white-space: nowrap; }
    </style>
    <div vw-access-button></div><main>${conteudo}</main>
  `);
}

const texto = 'Texto longo que fica sob o botão de acessibilidade';

test('identifica parágrafo visível coberto', async ({ page }) => {
  await apresentarConteudo(page, `<p class="alvo">${texto}</p>`);
  expect(await elementosCobertos(page, 'main')).toHaveLength(1);
});

test('ignora texto visível distante', async ({ page }) => {
  await apresentarConteudo(page, '<p class="alvo distante">Texto distante</p>');
  expect(await elementosCobertos(page, 'main')).toHaveLength(0);
});

test('ignora legenda exclusiva para leitor de tela', async ({ page }) => {
  await apresentarConteudo(
    page,
    `<table class="alvo"><tr><td><table><caption class="sr-only">${texto}</caption></table></td></tr></table>`,
  );
  expect(await elementosCobertos(page, 'main')).toHaveLength(0);
});

test('identifica legenda visível coberta', async ({ page }) => {
  await apresentarConteudo(
    page,
    `<table class="alvo"><tr><td><table><caption>${texto}</caption></table></td></tr></table>`,
  );
  expect(await elementosCobertos(page, 'main')).toHaveLength(1);
});

test('ignora texto com visibilidade oculta', async ({ page }) => {
  await apresentarConteudo(page, `<p class="alvo" style="visibility:hidden">${texto}</p>`);
  expect(await elementosCobertos(page, 'main')).toHaveLength(0);
});

test('identifica controle coberto', async ({ page }) => {
  await apresentarConteudo(page, '<button class="alvo">Salvar</button>');
  expect(await elementosCobertos(page, 'main')).toHaveLength(1);
});

test('identifica elemento visível na altura dos botões', async ({ page }) => {
  await apresentarConteudo(page, '<p class="alvo distante">Texto distante</p>');
  expect(await elementosNaAlturaDosBotoes(page, 'main')).toHaveLength(1);
});

test('considera apenas a parte visível dentro da área de rolagem', async ({ page }) => {
  await apresentarConteudo(
    page,
    '<div style="position:relative;overflow:hidden;width:320px;height:350px"><button class="alvo">Salvar</button></div>',
  );
  expect(await elementosCobertos(page, 'main')).toHaveLength(1);
  await page.locator('main div').evaluate((elemento) => {
    elemento.style.height = '340px';
  });
  expect(await elementosCobertos(page, 'main')).toHaveLength(0);
});
