import { expect, test, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { entrarEAbrir, PublicacoesSimuladas } from '../support/api-das-publicacoes-da-fase';
import { resetPasswords } from '../support/keycloak-login';

/**
 * O cabeçalho do acompanhamento com três botões, um deles longo, na tela de verdade: o de tentar de
 * novo aparece quando a leitura das capacidades na banca falha. O retrato de cada largura acompanha
 * o resultado.
 */

const LARGURAS = [320, 640, 900, 1100, 1366, 1920];
const ROTA_DAS_CAPACIDADES = new RegExp(
  `/processos-seletivos/${PROCESSO_ID}/capacidades-na-banca$`,
);

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

async function abrirComOBotaoLongo(page: Page): Promise<void> {
  // Larga o bastante para o título aparecer na abertura: o que se mede são as larguras seguintes.
  await page.setViewportSize({ width: 1920, height: 800 });
  const api = new PublicacoesSimuladas(['selecao:documentos-da-fase:publicar']);
  await api.instalar(page);
  await page.route(ROTA_DAS_CAPACIDADES, (route) => route.abort('connectionrefused'));
  await entrarEAbrir(page, `/acompanhamento/processos/${PROCESSO_ID}`);
  await expect(page.getByRole('button', { name: /acesso pelas bancas/ })).toBeVisible();
}

/** A largura do título e a que ele deveria conservar, e se algum botão passa do cabeçalho. */
function medir(page: Page) {
  return page.evaluate(() => {
    const um = (seletor: string) => document.querySelector(seletor) as HTMLElement;
    const area = um('.page-header').getBoundingClientRect();
    const botoes = [...document.querySelectorAll('.page-header__actions .btn')];
    return {
      titulo: um('.page-header__title').getBoundingClientRect().width,
      minimo: Math.min(area.width, 320) - 1,
      botaoFora: botoes.some((botao) => botao.getBoundingClientRect().right > area.right + 0.5),
    };
  });
}

test('o nome do processo continua legível com os botões largos', async ({ page }, info) => {
  await abrirComOBotaoLongo(page);

  for (const largura of LARGURAS) {
    await page.setViewportSize({ width: largura, height: 800 });
    const { titulo, minimo, botaoFora } = await medir(page);
    await page.screenshot({ path: info.outputPath(`cabecalho-${largura}.png`) });
    expect.soft(titulo, `título em ${largura} px`).toBeGreaterThanOrEqual(minimo);
    expect.soft(botaoFora, `botão fora do cabeçalho em ${largura} px`).toBe(false);
  }
});
