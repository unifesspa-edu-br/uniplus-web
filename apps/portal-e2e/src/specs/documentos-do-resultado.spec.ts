import { expect, test } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA } from '@uniplus/shared-e2e';
import { simularDocumentos } from '../support/documentos-do-resultado-simulados';
import { abrirInscricoes, tabularAte } from '../support/recurso-na-tela';

for (const largura of [1280, 320]) {
  test(`documentos do resultado são acessíveis em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await simularDocumentos(page);
    await abrirInscricoes(page);
    const area = page.locator('ptl-resultado-da-inscricao');
    await expect(
      area.getByRole('heading', {
        name: /Resultado da classificação\s*— Preliminar\s*— Publicado em 26\/01\/2027/,
      }),
    ).toBeVisible();
    const principal = area.getByRole('link', {
      name: /resultado\.pdf.*Resultado da classificação.*Preliminar.*Processo de teste/,
    });
    const lista = area.getByRole('link', {
      name: /lista\.pdf.*Resultado da classificação.*Preliminar.*Processo de teste/,
    });
    await expect(principal).toHaveAttribute('href', '/resultado.pdf');
    await expect(lista).toHaveAttribute('href', '/lista.pdf');
    await tabularAte(page, principal);
    await page.keyboard.press('Tab');
    await expect(lista).toBeFocused();
    expect(await horizontalOverflow(page)).toEqual([]);
    expect(
      (await runAxeWcagAA(page, { include: 'ptl-resultado-da-inscricao' })).violations,
    ).toEqual([]);
  });
}

test('recupera publicações sem ocultar o resultado', async ({ page }) => {
  await simularDocumentos(page, true);
  await abrirInscricoes(page);
  const area = page.locator('ptl-resultado-da-inscricao');
  await expect(
    area.getByRole('heading', { name: /Resultado da classificação.*Preliminar/ }),
  ).toBeVisible();
  await expect(area.getByText('Não foi possível carregar os documentos publicados')).toBeVisible();
  await expect(area.getByRole('link', { name: /Ver recursos/ })).toBeVisible();
  const tentar = area.getByRole('button', { name: /Tentar novamente/ });
  await tabularAte(page, tentar);
  await page.keyboard.press('Enter');
  await expect(area.getByRole('link', { name: /resultado\.pdf/ })).toBeVisible();
  await expect(area).toBeFocused();
});
