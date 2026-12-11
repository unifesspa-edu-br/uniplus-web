import { expect, test } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { abrirListaSimulada, DIREITO } from '../support/lista-de-espera-simulada';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  test(`confirmação do envio no tema ${tema}`, async ({ page }) => {
    const preferencia = { tema, fonte: 'default' } as const;
    await instalarPreferencia(page, preferencia);
    await page.setViewportSize({ width: 320, height: 720 });
    await abrirListaSimulada(page);
    await conferirPreferenciaAplicada(page, preferencia);
    await expect(page.getByRole('button', { name: 'Enviar inscrição' })).toHaveCount(0);
    await page.getByText(`Apenas ${DIREITO}`, { exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Passo anterior e seguinte' })
      .getByRole('button', { name: 'Avançar para Revisão e aceite' })
      .click();
    await page.getByRole('button', { name: 'Enviar inscrição' }).click();
    const aviso = page.getByText('Inscrição realizada com sucesso!', { exact: true });
    await expect(aviso).toBeVisible();
    await assertReflowContract(page);
    const resultado = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
    expect(resultado.violations).toEqual([]);
    await page.reload();
    await expect(aviso).toHaveCount(0);
    await page.goBack();
    await page.goForward();
    await expect(aviso).toHaveCount(0);
  });
}
