import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { arquivoDeEnvio } from '../fixtures/arquivo-do-inep-sintetico';
import {
  ACCEPT_DO_ENVIO,
  ROTA_DO_ARQUIVO_DA_PARTE,
  envioDeDuasPartes,
} from '../fixtures/envio-em-partes-do-enem';
import { problema, simularApi, texto, type Cenario } from '../fixtures/notas-do-enem';
import {
  INSCRITAS,
  abrir,
  cartaoDeEnvio,
  escolherEdicao,
  identificadoresDe,
  semNenhumCpfNaTela,
} from '../support/passos-da-tela-de-notas-do-enem';

/** Download de cada parte do envio ao INEP, com a API simulada: o tipo pedido e as recusas 404 e 422. */

async function abrirComAsPartes(page: Page, cenario: Cenario = {}) {
  const registro = await simularApi(page, { envios: [envioDeDuasPartes()], ...cenario });
  await abrir(page);
  await escolherEdicao(cartaoDeEnvio(page), 'Envios gerados desta edição');
  return registro;
}

/** A resposta do download da parte, para conferir o que a API devolveu antes de a tela a explicar. */
function respostaDoDownload(page: Page, numero: number) {
  return page.waitForResponse(
    (resposta) =>
      ROTA_DO_ARQUIVO_DA_PARTE.exec(new URL(resposta.url()).pathname)?.[1] === `${numero}`,
  );
}

test.describe('Partes do envio ao INEP', () => {
  test('lista cada parte com os CPFs e baixa só a parte escolhida', async ({ page }) => {
    const registro = await abrirComAsPartes(page, {
      arquivoDaParte: texto(arquivoDeEnvio(INSCRITAS)),
    });
    const partes = cartaoDeEnvio(page).getByRole('table', {
      name: /^Partes do envio mais recente/,
    });

    await expect(partes.getByRole('row')).toHaveCount(3);
    await expect(partes.getByRole('row', { name: /^2 de 2/ })).toContainText('Pendente');
    const download = page.waitForEvent('download');
    await partes.getByRole('button', { name: 'Baixar parte 2' }).click();

    expect((await download).suggestedFilename()).toBe('medicina-2027-envio-2025-parte-2-de-2.txt');
    expect(registro.partes.map((parte) => parte.numero)).toEqual([2]);
    await semNenhumCpfNaTela(page);
  });

  test('o download da parte pede o tipo do envio ao INEP no cabeçalho Accept', async ({ page }) => {
    const registro = await abrirComAsPartes(page);
    const pedido = page.waitForRequest((requisicao) =>
      ROTA_DO_ARQUIVO_DA_PARTE.test(new URL(requisicao.url()).pathname),
    );

    await cartaoDeEnvio(page).getByRole('button', { name: 'Baixar parte 1' }).click();

    expect((await pedido).method()).toBe('GET');
    expect((await pedido).headers()['accept']).toBe(ACCEPT_DO_ENVIO);
    expect(registro.partes).toEqual([{ numero: 1, accept: ACCEPT_DO_ENVIO }]);
  });

  test('parte não encontrada (404): a recusa chega como problem+json e aparece na tela', async ({
    page,
  }) => {
    await abrirComAsPartes(page, {
      arquivoDaParte: problema(
        404,
        'parte_do_envio_nao_encontrada',
        'A parte do envio não foi encontrada',
      ),
    });
    const resposta = respostaDoDownload(page, 1);

    await cartaoDeEnvio(page).getByRole('button', { name: 'Baixar parte 1' }).click();

    const recebida = await resposta;
    expect(recebida.status()).toBe(404);
    expect(recebida.headers()['content-type']).toContain('application/problem+json');
    const alerta = cartaoDeEnvio(page)
      .getByRole('alert')
      .filter({ hasText: 'Não foi possível baixar a parte.' });
    await expect(alerta).toBeFocused();
    await expect(alerta).toContainText('A parte do envio não foi encontrada');
    await expect(alerta).toContainText('Releia o histórico de envios.');
    await expect(cartaoDeEnvio(page).getByRole('button', { name: 'Baixar parte 1' })).toBeEnabled();
  });

  test('recusa 422 do download da parte: chega como problem+json e aparece na tela sem salvar arquivo', async ({
    page,
  }) => {
    await abrirComAsPartes(page, {
      arquivoDaParte: problema(
        422,
        'edicao_nao_admitida',
        'A edição do ENEM não é uma das aceitas pelo processo',
      ),
    });
    const resposta = respostaDoDownload(page, 2);
    let baixou = false;
    page.on('download', () => (baixou = true));

    await cartaoDeEnvio(page).getByRole('button', { name: 'Baixar parte 2' }).click();

    const recebida = await resposta;
    expect(recebida.status()).toBe(422);
    expect(recebida.headers()['content-type']).toContain('application/problem+json');
    const alerta = cartaoDeEnvio(page)
      .getByRole('alert')
      .filter({ hasText: 'Não foi possível baixar a parte.' });
    await expect(alerta).toContainText('A edição do ENEM não é uma das aceitas pelo processo');
    expect(baixou).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });
});
