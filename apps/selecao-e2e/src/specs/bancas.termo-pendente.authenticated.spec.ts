import { expect, test } from '@playwright/test';
import {
  abrirAAbaDasBancas,
  abrirABanca,
  botaoSubstituir,
  composicaoNaTela,
  DIOGO,
  enviarASubstituicao,
  ISABELLA,
  janela,
  MARLENE,
  preencherPeriodoEMotivo,
  RENATO,
  servidorDasSubstituicoes,
  simularABanca,
  substitutaNaJanela,
  tabelaDasSubstituicoes,
} from '../support/api-das-substituicoes';
import {
  aceitarOTermo,
  continuarSemAsAcoesDoPerfil,
  simularTermoPendente,
} from '../support/termo-pendente';

/**
 * Recusa por termo de confidencialidade pendente nas telas das bancas, com a API simulada: quem
 * fechou o pedido de aceite volta a recebê-lo quando a API recusa por causa do termo.
 */

const PESSOAS = [MARLENE, DIOGO, RENATO, ISABELLA];

test.describe('Bancas com o termo de confidencialidade pendente', () => {
  test('a composição recusada pede o aceite e aparece depois dele', async ({ page }) => {
    await simularABanca(page, servidorDasSubstituicoes(PESSOAS));
    await simularTermoPendente(page, /\/composicao$/);
    await abrirAAbaDasBancas(page);
    await continuarSemAsAcoesDoPerfil(page);

    await abrirABanca(page);
    await aceitarOTermo(page);

    await expect(composicaoNaTela(page).getByRole('table').first()).toBeVisible();
    await expect(page.getByText('Acesso negado')).toHaveCount(0);
  });

  test('o registro recusado pede o aceite e é aceito ao ser repetido', async ({ page }) => {
    const servidor = servidorDasSubstituicoes(PESSOAS);
    await simularABanca(page, servidor);
    await simularTermoPendente(page, /\/substituicoes$/);
    await abrirAAbaDasBancas(page);
    await continuarSemAsAcoesDoPerfil(page);
    await abrirABanca(page);

    await botaoSubstituir(page, RENATO.nome).click();
    await substitutaNaJanela(page).selectOption(ISABELLA.id);
    await preencherPeriodoEMotivo(page);
    // Recusada pelo termo, a janela do registro fica aberta.
    await janela(page).getByRole('button', { name: 'Registrar substituição' }).click();
    await aceitarOTermo(page);
    await enviarASubstituicao(page);

    await expect(tabelaDasSubstituicoes(page)).toContainText(RENATO.nome);
    expect(servidor.pedidos).toHaveLength(1);
  });
});
