import { expect, test } from '@playwright/test';
import { esperarOperacaoEmCurso } from '@uniplus/shared-e2e';
import { abrirConfirmacao, mockApi } from '../support/escritas-dos-campi';
import { gravarPreferencias } from '../support/listas-de-tipos-e-dados';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

test.describe('Frase da operação em andamento — diálogo da configuração', () => {
  for (const tamanho of [
    { width: 320, height: 720 },
    { width: 1366, height: 900 },
  ]) {
    for (const tema of ['light', 'contrast'] as const) {
      test(`exibe a frase na largura de ${tamanho.width} px com tema ${tema}`, async ({ page }) => {
        await page.setViewportSize(tamanho);
        await page.addInitScript(gravarPreferencias, tema);
        await mockConfiguracaoRuntimeConfig(page);
        const { liberar } = await mockApi(page, [{ status: 204 }], 'sem-o-campus');
        try {
          const { dialogo } = await abrirConfirmacao(page);
          await dialogo.getByRole('button', { name: 'Remover', exact: true }).click();
          await esperarOperacaoEmCurso(dialogo, 'Aguarde a remoção terminar.');
          await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
          liberar();
          await expect(dialogo).toBeHidden();
        } finally {
          liberar();
        }
      });
    }
  }
});
