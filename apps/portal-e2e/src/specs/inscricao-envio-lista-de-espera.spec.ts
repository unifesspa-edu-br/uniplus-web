import { expect, test } from '@playwright/test';
import { abrirListaSimulada, DIREITO, PERGUNTA } from '../support/lista-de-espera-simulada';

test('envia a segunda opção e mostra o curso no comprovante', async ({ page }) => {
  const enviado = await abrirListaSimulada(page);
  await page.getByText(`Apenas ${DIREITO}`, { exact: true }).click();
  await page.getByRole('button', { name: 'Enviar inscrição' }).click();
  await expect.poll(() => enviado()?.ofertaCursoListaDeEsperaId).toBe('oferta-2');
  await expect(page.getByRole('main')).toContainText(DIREITO);
});

test('envia a recusa de participação e mostra o comprovante', async ({ page }) => {
  const enviado = await abrirListaSimulada(page);
  await page.getByText('Não quero participar', { exact: true }).click();
  await page.getByRole('button', { name: 'Enviar inscrição' }).click();
  await expect.poll(() => enviado()?.ofertaCursoListaDeEsperaId).toBeNull();
  await expect(page.getByRole('main')).toContainText('Não participa');
});

test('ao tentar enviar sem resposta mostra a pendência no curso', async ({ page }) => {
  await abrirListaSimulada(page);
  await page.getByRole('button', { name: 'Enviar inscrição' }).click();
  await expect(page.getByRole('radiogroup', { name: PERGUNTA })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: PERGUNTA })).toContainText(
    'Falta responder à pergunta da lista de espera.',
  );
});
