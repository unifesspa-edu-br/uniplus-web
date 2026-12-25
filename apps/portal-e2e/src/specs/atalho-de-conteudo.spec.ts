import { expect, test } from '@playwright/test';
import { conferirAtalhoDeConteudo } from '@uniplus/shared-e2e';
import { abrirFormularioQueSalva } from '../support/convocacao-simulada';
import {
  prepararAparelho,
  responderNaUltimaSecao,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';

for (const largura of [320, 1280]) {
  test(`o atalho para o conteúdo mantém o que foi digitado, em ${largura} px`, async ({ page }) => {
    await prepararAparelho(page, DURANTE_O_PRAZO, largura);
    await abrirFormularioQueSalva(page);
    await responderNaUltimaSecao(page, 'Resposta ainda não salva');

    await conferirAtalhoDeConteudo(page);

    await expect(respostaFinal(page)).toHaveValue('Resposta ainda não salva');
  });
}
