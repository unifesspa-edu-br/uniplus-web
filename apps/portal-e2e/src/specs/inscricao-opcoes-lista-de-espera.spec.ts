import { irAoUltimoPasso } from '../support/passos-da-inscricao';
import { expect, test } from '@playwright/test';
import { abrirListaSimulada, FISICA, DIREITO, PERGUNTA } from '../support/lista-de-espera-simulada';

test('uma única oferta permite escolher esse curso', async ({ page }) => {
  await abrirListaSimulada(page, true, true);
  const grupo = page.getByRole('radiogroup', { name: PERGUNTA });
  await expect(grupo.getByRole('radio')).toHaveCount(1);
  await expect(grupo.getByRole('radio', { name: `Apenas ${FISICA}` })).toBeVisible();
  await expect(grupo.getByRole('radio', { name: 'Não quero participar' })).toHaveCount(0);
});

test('edital que pede mostra a pergunta sem resposta e apresenta apenas cursos', async ({
  page,
}) => {
  await abrirListaSimulada(page);
  const primeira = page.locator('#inscricao-oferta input');
  await primeira.focus();
  await primeira.press('ArrowDown');
  await primeira.press('Enter');
  const grupo = page.getByRole('radiogroup', { name: PERGUNTA });
  await expect(grupo).toBeVisible();
  await expect(grupo.locator('input:checked')).toHaveCount(0);
  await expect(grupo.getByRole('radio', { name: 'Não quero participar' })).toHaveCount(0);
  await expect(grupo.getByRole('radio', { name: /^Apenas / })).toHaveCount(1);
  await expect(grupo.getByRole('radio')).toHaveCount(1);
});

test('edital sem indicação não mostra a pergunta nem a linha no comprovante', async ({ page }) => {
  const enviado = await abrirListaSimulada(page, false);
  await expect(page.getByRole('radiogroup', { name: PERGUNTA })).toHaveCount(0);
  await irAoUltimoPasso(page);
  await page.getByRole('button', { name: 'Enviar inscrição' }).click();
  await expect.poll(() => enviado()).toBeDefined();
  expect(enviado()?.ofertaCursoListaDeEsperaId ?? null).toBeNull();
  await expect(page.getByRole('main')).not.toContainText('Lista de espera');
});

test('trocar a primeira opção limpa e anuncia a indicação', async ({ page }) => {
  await abrirListaSimulada(page);
  const grupo = page.getByRole('radiogroup', { name: PERGUNTA });
  await grupo.getByText(`Apenas ${FISICA}`, { exact: true }).click();
  await page.locator('#inscricao-oferta input').fill('Direito');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(grupo.locator('input:checked')).toHaveCount(0);
  await expect(grupo).toContainText('A indicação da lista de espera foi limpa. Escolha novamente.');
  await expect(
    page
      .locator('[aria-live="polite"]')
      .filter({ hasText: 'A indicação da lista de espera foi limpa.' }),
  ).toHaveCount(1);
  await expect(grupo.getByRole('radio', { name: `Apenas ${DIREITO}` })).toBeVisible();
});
