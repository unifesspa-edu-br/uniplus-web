import { expect, test } from '@playwright/test';
import { conferirFocoAoFecharOMenu } from '@uniplus/shared-e2e';
import { abrirFormularioQueSalva } from '../support/convocacao-simulada';
import { prepararAparelho } from '../support/formulario-da-convocacao-na-tela';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';

test('fechar o menu não deixa o foco sem lugar, mesmo com a tela alargada', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 800);
  await abrirFormularioQueSalva(page);

  const endereco = page.url();

  await conferirFocoAoFecharOMenu(page);

  await expect(page).toHaveURL(endereco);
});
