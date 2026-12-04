import { expect, test, type Page, type Locator } from '@playwright/test';
import { abrirEditor } from '../support/demonstracao-do-editor';

test.beforeEach(async ({ page }) => abrirEditor(page));

test('Tab alcança a barra e depois o campo', async ({ page }) => {
  const primeiro = page.getByRole('button', { name: 'Desfazer' });
  await focarBarra(page);
  await expect(primeiro).toBeFocused();
  expect(await primeiro.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Tab');
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await expect(campo).toBeFocused();
  expect(await campo.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');
});

for (const [tecla, esperado, inicio, fim] of [
  ['b', '**termo**', 2, 7],
  ['i', '*termo*', 1, 6],
] as const) {
  test(`Ctrl+${tecla} formata a seleção`, async ({ page }) => {
    const campo = await selecionarTexto(page);
    await page.keyboard.press(`Control+${tecla}`);
    await expect(campo).toHaveValue(esperado);
    await conferirSelecao(campo, inicio, fim);
  });
}

test('Ctrl+K insere link com endereço', async ({ page }) => {
  const campo = await selecionarTexto(page);
  await page.keyboard.press('Control+k');
  await page.getByLabel('Endereço do link').fill('https://exemplo.org');
  await page.getByRole('dialog').getByRole('button', { name: 'Inserir link' }).click();
  await expect(campo).toHaveValue('[termo](https://exemplo.org)');
  await conferirSelecao(campo, 1, 6);
});

test('Ctrl+Z desfaz e Ctrl+Shift+Z refaz', async ({ page }) => {
  const campo = await selecionarTexto(page);
  await page.keyboard.press('Control+b');
  await conferirSelecao(campo, 2, 7);
  await page.keyboard.press('Control+z');
  await expect(campo).toHaveValue('termo');
  await conferirSelecao(campo, 0, 5);
  await page.keyboard.press('Control+Shift+z');
  await expect(campo).toHaveValue('**termo**');
  await conferirSelecao(campo, 2, 7);
});

test('Ctrl+B insere marcador na seleção vazia', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('fim');
  await campo.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 0));
  await page.keyboard.press('Control+b');
  await expect(campo).toHaveValue('**texto**fim');
  await conferirSelecao(campo, 2, 7);
  await page.keyboard.press('Control+z');
  await expect(campo).toHaveValue('fim');
  await conferirSelecao(campo, 0, 0);
});

test('setas, Home e End navegam pela barra', async ({ page }) => {
  await focarBarra(page);
  for (const [tecla, nome] of [
    ['ArrowRight', 'Refazer'],
    ['ArrowLeft', 'Desfazer'],
    ['End', 'Sucesso'],
    ['Home', 'Desfazer'],
  ]) {
    await page.keyboard.press(tecla);
    await expect(page.getByRole('button', { name: nome, exact: true })).toBeFocused();
  }
});

test('foco visível em cores forçadas', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await focarBarra(page);
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeFocused();
  await conferirContorno(page.getByRole('button', { name: 'Desfazer' }));
  await page.keyboard.press('Tab');
  await conferirContorno(page.getByRole('textbox', { name: 'Texto do termo' }));
});

test('Tabela preserva o texto selecionado', async ({ page }) => {
  const campo = await selecionarTexto(page);
  await page.getByRole('button', { name: 'Tabela', exact: true }).click();
  await expect(campo).toHaveValue(/\| termo \| Texto \|/);
});

test('aviso aparece e desaparece', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('<b>termo</b>');
  await expect(page.locator('.alert--warning')).toBeVisible();
  await campo.fill('termo');
  await expect(page.locator('.alert--warning')).toHaveCount(0);
});

test('campo obrigatório vazio e tocado é inválido', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.focus();
  await campo.blur();
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
});

test('estrutura acessível do editor', async ({ page }) => {
  await expect(page.getByRole('toolbar', { name: 'Formatação do texto' })).toMatchAriaSnapshot({
    name: 'barra.aria.yml',
  });
  await expect(page.getByRole('textbox', { name: 'Texto do termo' })).toMatchAriaSnapshot({
    name: 'campo.aria.yml',
  });
  await page.getByRole('tab', { name: 'Visualizar' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Visualizar' })).toMatchAriaSnapshot({
    name: 'visualizar.aria.yml',
  });
});

async function selecionarTexto(page: Page) {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('termo');
  await campo.selectText();
  return campo;
}

async function focarBarra(page: Page): Promise<void> {
  const primeiro = page.getByRole('button', { name: 'Desfazer' });
  for (
    let i = 0;
    i < 100 && !(await primeiro.evaluate((el) => el === document.activeElement));
    i++
  ) {
    await page.keyboard.press('Tab');
  }
}

async function conferirSelecao(campo: Locator, inicio: number, fim: number): Promise<void> {
  await expect
    .poll(() => campo.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd]))
    .toEqual([inicio, fim]);
}

async function conferirContorno(alvo: Locator): Promise<void> {
  await expect(alvo).toBeFocused();
  const contorno = await alvo.evaluate((el) => {
    const estilo = getComputedStyle(el);
    return [estilo.outlineStyle, parseFloat(estilo.outlineWidth), estilo.outlineColor];
  });
  expect(contorno[0]).not.toBe('none');
  expect(contorno[1]).toBeGreaterThanOrEqual(2);
  expect(contorno[2]).not.toBe('transparent');
}
