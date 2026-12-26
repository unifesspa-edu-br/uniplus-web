import { expect, test, type Page } from '@playwright/test';
import { cadastroDisponivel } from '../fixtures/parecer-dos-documentos';
import { ServidorDoParecer } from '../support/api-do-parecer-dos-documentos';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { abrirCadastro } from '../support/tela-do-parecer-dos-documentos';

const tituloDoParecer = (page: Page) =>
  page.getByRole('heading', { level: 2, name: 'Parecer', exact: true });

async function abrirDisponivel(page: Page, servidor: ServidorDoParecer) {
  await abrirCadastro(page, servidor);
  const assumir = page.getByRole('button', {
    name: /^Assumir o cadastro da inscrição 2027000001,/,
  });
  await expect(assumir).toBeVisible();
  await tabularAte(page, assumir);
  await expect(assumir).toBeFocused();
}

test.describe('Cadastro disponível: assumir só pelo teclado', () => {
  test('assume, abre o parecer na mesma página e o foco vai para o título', async ({ page }) => {
    const servidor = new ServidorDoParecer({ cadastros: [cadastroDisponivel()] });
    await abrirDisponivel(page, servidor);
    const endereco = page.url();

    await page.keyboard.press('Enter');

    await expect(page.getByRole('button', { name: 'Registrar parecer' })).toBeVisible();
    await expect(tituloDoParecer(page)).toBeFocused();
    await expect(page.getByText(/^Cadastro assumido: /).first()).toBeVisible();
    expect(page.url()).toBe(endereco);
    expect(servidor.pedidos('POST', '/assuncao')).toHaveLength(1);
  });

  test('sem conseguir reler, «Tentar novamente» leva ao parecer, e não ao começo da página', async ({
    page,
  }) => {
    const servidor = new ServidorDoParecer({ cadastros: [cadastroDisponivel()] });
    servidor.leiturasComFalhaDepoisDeAssumir = 1;
    await abrirDisponivel(page, servidor);
    await page.keyboard.press('Enter');
    const tentar = page.getByRole('button', { name: 'Tentar novamente' });
    await expect(tentar).toBeVisible();
    await tabularAte(page, tentar);

    await page.keyboard.press('Enter');

    await expect(page.getByRole('button', { name: 'Registrar parecer' })).toBeVisible();
    await expect(tituloDoParecer(page)).toBeFocused();
  });
});
