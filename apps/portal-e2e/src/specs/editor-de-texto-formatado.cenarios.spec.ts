import { expect, test } from '@playwright/test';
import { abrirEditor } from '../support/demonstracao-do-editor';

test.beforeEach(async ({ page }) => abrirEditor(page));

test('continua e encerra a lista numerada', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('1. Primeiro');
  await page.keyboard.press('Enter');
  await expect(campo).toHaveValue('1. Primeiro\n2. ');
  await page.keyboard.press('Enter');
  await expect(campo).toHaveValue('1. Primeiro\n');
});

test('muda o nivel e libera a saida por Tab', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('- Primeiro\n- Segundo');
  await page.keyboard.press('Tab');
  await expect(campo).toHaveValue('- Primeiro\n    - Segundo');
  await page.keyboard.press('Shift+Tab');
  await expect(campo).toHaveValue('- Primeiro\n- Segundo');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(campo).not.toBeFocused();
});

test('desliga o negrito', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('**termo**');
  await campo.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(3, 3));
  await campo.press('ArrowRight');
  const botao = page.getByRole('button', { name: 'Negrito', exact: true });
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
  await botao.click();
  await expect(campo).toHaveValue('termo');
  await expect(botao).toHaveAttribute('aria-pressed', 'false');
});

test('recusa colagem acima do limite', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('termo');
  await page.evaluate(() => navigator.clipboard.writeText('a'.repeat(100001)));
  await campo.focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(campo).toHaveValue('termo');
  await expect(campo).toBeFocused();
  await expect(page.getByText(/impede a colagem/)).toBeVisible();
});

test('Meta+B aplica negrito', async ({ page }) => {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await campo.fill('termo');
  await campo.selectText();
  await page.keyboard.press('Meta+b');
  await expect(campo).toHaveValue('**termo**');
});

for (const tecla of ['Control+Enter', 'Meta+Enter']) {
  test(`${tecla} preserva texto e pagina`, async ({ page }) => {
    const campo = page.getByRole('textbox', { name: 'Texto do termo' });
    await campo.fill('termo');
    const url = page.url();
    await page.keyboard.press(tecla);
    await expect(campo).toHaveValue('termo');
    await expect(page).toHaveURL(url);
  });
}

test('titulos respeitam o nivel da regiao', async ({ page }) => {
  await page.route('**/assets/demonstracao/texto-formatado.md', (rota) =>
    rota.fulfill({ body: '## Secao\n\n### Detalhe', contentType: 'text/plain' }),
  );
  await page.goto('/demonstracao/texto-formatado');
  await expect(
    page.getByRole('heading', { name: 'Demonstração do texto formatado', level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Secao', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Detalhe', level: 3 })).toBeVisible();
});
