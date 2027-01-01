import { expect, test } from '@playwright/test';
import {
  prepararFaltas,
  SEGUNDA_SESSAO_COM_PRESENCA,
  SESSAO_COM_PRESENCA,
} from '../support/api-da-presenca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';

test.describe('Faltas das pessoas marcadas pelo teclado', () => {
  test('registra duas sessões, exige motivo e devolve o foco à tela', async ({ page }) => {
    const api = await prepararFaltas(page);
    const primeira = page.getByRole('checkbox', { name: /Marcar 20270000123/ });
    const segunda = page.getByRole('checkbox', { name: /Marcar 20270000789/ });
    for (const pessoa of [primeira, segunda]) {
      await tabularAte(page, pessoa);
      await page.keyboard.press('Space');
      await expect(pessoa).toBeChecked();
    }
    const botao = page.getByRole('button', { name: 'Registrar falta das pessoas marcadas' });
    await tabularAte(page, botao, 'Shift+Tab');
    await page.keyboard.press('Enter');
    const dialogo = page.getByRole('dialog', { name: 'Registrar falta' });
    const registrar = dialogo.getByRole('button', { name: 'Registrar 2 faltas' });
    await tabularAte(page, registrar);
    await page.keyboard.press('Enter');
    const motivo = dialogo.getByLabel('Motivo da falta');
    await expect(motivo).toBeFocused();
    await expect(motivo).toHaveAttribute('aria-invalid', 'true');
    await expect(motivo).toHaveAttribute('aria-describedby', 'sel-faltas-erro');
    await expect(dialogo.locator('#sel-faltas-erro')).toContainText('Informe o motivo da falta.');
    expect(api.gravacoes).toHaveLength(0);
    await page.keyboard.press('ArrowDown');
    await expect(motivo).toHaveValue('m1');
    await tabularAte(page, registrar);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('notification-host-title')).toHaveText('2 faltas registradas');
    expect(api.gravacoes).toHaveLength(1);
    expect(api.gravacoes[0].corpo).toEqual({
      sessoes: [
        {
          sessaoId: SESSAO_COM_PRESENCA.id,
          versaoDaSessao: 1,
          registros: [{ participacaoId: 'x1', situacao: 'FALTA', motivoId: 'm1' }],
        },
        {
          sessaoId: SEGUNDA_SESSAO_COM_PRESENCA.id,
          versaoDaSessao: 3,
          registros: [{ participacaoId: 'x4', situacao: 'FALTA', motivoId: 'm1' }],
        },
      ],
    });
    await expect(primeira).not.toBeChecked();
    await expect(segunda).not.toBeChecked();
    await expect(page.getByRole('heading', { level: 1, name: /Sessões —/ })).toBeFocused();
  });

  test('cancela e devolve o foco ao botão, com as pessoas ainda marcadas', async ({ page }) => {
    const api = await prepararFaltas(page);
    const pessoa = page.getByRole('checkbox', { name: /Marcar 20270000123/ });
    await tabularAte(page, pessoa);
    await page.keyboard.press('Space');
    const botao = page.getByRole('button', { name: 'Registrar falta das pessoas marcadas' });
    const dialogo = page.getByRole('dialog', { name: 'Registrar falta' });
    await tabularAte(page, botao, 'Shift+Tab');
    await page.keyboard.press('Enter');
    await tabularAte(page, dialogo.getByRole('button', { name: 'Cancelar' }));
    await page.keyboard.press('Enter');
    await expect(dialogo).toBeHidden();
    await expect(botao).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialogo).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(botao).toBeFocused();
    await expect(pessoa).toBeChecked();
    expect(api.gravacoes).toHaveLength(0);
  });

  test('mostra a recusa na pessoa da segunda sessão sem anunciar gravação', async ({ page }) => {
    const api = await prepararFaltas(page);
    api.status = 422;
    api.recusa = {
      status: 422,
      title: 'Recusado.',
      code: 'uniplus.teste.recusa',
      errors: [
        {
          field: 'sessoes[1].registros[0].participacaoId',
          code: 'teste',
          message: 'Pessoa recusada.',
        },
      ],
    };
    for (const numero of ['20270000123', '20270000789']) {
      await tabularAte(page, page.getByRole('checkbox', { name: new RegExp(`Marcar ${numero}`) }));
      await page.keyboard.press('Space');
    }
    await tabularAte(
      page,
      page.getByRole('button', { name: 'Registrar falta das pessoas marcadas' }),
      'Shift+Tab',
    );
    await page.keyboard.press('Enter');
    const dialogo = page.getByRole('dialog', { name: 'Registrar falta' });
    await tabularAte(page, dialogo.getByLabel('Motivo da falta'));
    await page.keyboard.press('ArrowDown');
    await tabularAte(page, dialogo.getByRole('button', { name: 'Registrar 2 faltas' }));
    await page.keyboard.press('Enter');
    await expect(dialogo.locator('li').nth(1)).toContainText('Pessoa recusada.');
    await expect(dialogo.locator('li').nth(0)).not.toContainText('Pessoa recusada.');
    await expect(page.getByText('2 faltas registradas')).toHaveCount(0);
    expect(api.gravacoes).toHaveLength(1);
  });
});
