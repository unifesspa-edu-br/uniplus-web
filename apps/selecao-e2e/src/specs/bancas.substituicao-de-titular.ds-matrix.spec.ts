import { expect, test } from '@playwright/test';
import {
  abrirAComposicao,
  avisos,
  botaoDoVice,
  DIOGO,
  ISABELLA,
  janela,
  MARLENE,
  RENATO,
  servidorDasSubstituicoes,
  substituicao,
} from '../support/api-das-substituicoes';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

test.describe('Substituição de titulares da banca — matriz DS @ds', () => {
  test('aviso, tabelas e janela do substituto do vice cumprem axe, reflow e foco', async ({
    page,
  }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    const pessoas = [MARLENE, DIOGO, RENATO, ISABELLA];
    await abrirAComposicao(page, servidorDasSubstituicoes(pessoas, [substituicao(MARLENE, DIOGO)]));
    await expect(avisos(page)).toContainText('Falta registrar quem ocupa o lugar do vice.');
    await conferirAcessibilidadeDaTela(page);

    await botaoDoVice(page).press('Enter');
    await expect(janela(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
    await conferirAcessibilidadeDaTela(page);

    await page.keyboard.press('Escape');
    await expect(botaoDoVice(page)).toBeFocused();
  });
});
