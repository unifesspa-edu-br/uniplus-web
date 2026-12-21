import { expect, test } from '@playwright/test';
import { conferirCaixaDaRecusa } from '../support/caixa-da-recusa-do-passo';
import {
  abrirCronograma,
  CODIGO,
  ID_RECUSA,
  MENSAGEM,
  TIPO,
} from '../support/recusa-da-referencia-temporal';

test.describe('Foco na recusa da gravação do cronograma — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await abrirCronograma(page, testInfo);
    await page.getByRole('button', { name: /Gravar e avançar/ }).click();
    await expect(page.locator('.step-error')).toBeFocused();
  });

  test('a caixa recebe o foco e o campo recusado continua associado à mensagem e ao código', async ({
    page,
  }) => {
    const caixa = page.getByRole('group', { name: 'Há 1 erro no formulário' });
    const campo = page.locator(TIPO);
    const recusa = page.locator(`#${ID_RECUSA}`);
    await expect(caixa).toBeFocused();
    await expect(campo).not.toBeFocused();
    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(campo).toHaveAttribute('aria-describedby', new RegExp(`\\b${ID_RECUSA}\\b`));
    await expect(recusa).toContainText(MENSAGEM);
    await expect(recusa).toContainText(CODIGO);
    await expect(caixa).toContainText(MENSAGEM);
    await expect(caixa).toContainText(CODIGO);
  });

  test('a caixa tem nome ligado ao título e anuncia as mensagens', async ({ page }) => {
    const caixa = page.getByRole('group', { name: 'Há 1 erro no formulário' });
    await expect(caixa).toHaveAttribute('aria-labelledby', 'resumo-do-erro-do-passo-titulo');
    await expect(caixa.locator('#resumo-do-erro-do-passo-titulo')).toHaveText(
      'Há 1 erro no formulário',
    );
    await expect(caixa.getByRole('alert')).toContainText(MENSAGEM);
    await expect(caixa.getByRole('alert')).toContainText(CODIGO);
  });

  test('a caixa fica visível depois da rolagem', async ({ page }) => {
    const caixa = page.locator('.step-error');
    await conferirCaixaDaRecusa(caixa);
  });
});
