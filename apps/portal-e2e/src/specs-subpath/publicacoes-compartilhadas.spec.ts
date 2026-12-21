import { expect, test } from '@playwright/test';
import { simularAutenticacao, simularServicos } from '../support/autenticacao';
import { simularListaDeProcessos } from '../support/link-das-publicacoes';

test('link compartilhado abre sob a base pública do portal', async ({ page }) => {
  await simularServicos(page);
  await simularAutenticacao(page);
  await simularListaDeProcessos(page);
  await page.route(/\/api\/portal\/certames\/processo-compartilhado$/, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      json: {
        identificador: 'processo-compartilhado',
        nome: 'Processo compartilhado',
        numeroEdital: null,
        situacao: 'encerradas',
        documentoEditalUrl: null,
        dataDoAto: null,
        aviso: null,
        linhaDoTempo: [],
      },
    }),
  );
  await page.goto('processos?publicacoes=processo-compartilhado');
  await expect(page).toHaveURL(/publicacoes=processo-compartilhado/);
  await expect(page.locator('base')).toHaveAttribute('href', '/portal/');
  await expect(page.getByRole('heading', { name: 'Processo compartilhado' })).toBeFocused();
  await expect(
    page.getByRole('button', { name: /Ver publicações.*Processo compartilhado/ }),
  ).toHaveAttribute('aria-expanded', 'true');
});
