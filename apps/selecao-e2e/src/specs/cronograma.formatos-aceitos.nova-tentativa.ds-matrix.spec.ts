import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { CORS } from '../support/api-da-unidade-da-fase';
import { ampliarPara200PorCento } from '../support/ampliacao';
import {
  pararAGravacaoDasExigencias,
  type ExigenciasGravadas,
} from '../support/api-das-exigencias-do-processo';
import {
  conferirAcessibilidade,
  conferirLeiaute,
  prepararCenario,
  tabularAte,
} from '../support/cenario-das-regras-de-comprovacao';
import { abrirDocumento, gravarExigencias } from '../support/conferencia-do-prazo-e-da-validade';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { textosCortados } from '../support/teclado-das-decisoes';

function contarPedidos(page: Page): () => number {
  let quantidade = 0;
  page.on('request', (pedido) => {
    if (/\/selecao\/vocabularios\/formatos-permitidos(?:\?.*)?$/.test(pedido.url())) quantidade++;
  });
  return () => quantidade;
}

async function recusarFormatos(page: Page): Promise<void> {
  await page.route(/\/selecao\/vocabularios\/formatos-permitidos(?:\?.*)?$/, async (rota) => {
    if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: CORS });
    await rota.fulfill({ status: 500, headers: CORS });
  });
}

async function prepararFalha(
  page: Page,
  testInfo: TestInfo,
): Promise<{
  pedidos: () => number;
  gravadas: ExigenciasGravadas;
}> {
  let pedidos: () => number = () => 0;
  const gravadas = await prepararCenario(page, testInfo, async (pagina) => {
    pedidos = contarPedidos(pagina);
    await recusarFormatos(pagina);
  });
  gravadas.codigoDaRecusa = 'uniplus.validacao';
  gravadas.campoDaRecusa = 'regrasDeComprovacao';
  gravadas.mensagemDaRecusa = 'Não foi possível gravar os documentos.';
  await abrirDocumento(page);
  await marcarOpcao(page, page.getByLabel('Somente estes formatos', { exact: true }));
  await expect(botao(page)).toBeVisible();
  return { pedidos, gravadas };
}

function botao(page: Page): Locator {
  return page.locator('sel-arquivo-aceito').getByRole('button', { name: 'Tentar novamente' });
}

async function conferirTela(page: Page): Promise<void> {
  await conferirLeiaute(page);
  await botao(page).scrollIntoViewIfNeeded();
  await expect(botao(page)).toBeVisible();
  await expect(botao(page)).toBeInViewport({ ratio: 1 });
}

test.describe('Formatos aceitos: nova tentativa da falha de leitura — matriz DS @ds', () => {
  test('mantém a tentativa no teclado e impede requisições durante a gravação', async ({
    page,
  }, testInfo) => {
    const catalogo = await prepararFalha(page, testInfo);
    pararAGravacaoDasExigencias(catalogo.gravadas);
    try {
      await gravarExigencias(page, catalogo.gravadas);
      await expect(page.getByRole('button', { name: /Salvando/ })).toHaveAttribute(
        'aria-busy',
        'true',
      );
      await expect(botao(page)).toHaveAttribute('aria-disabled', 'true');
      await expect(botao(page)).not.toHaveAttribute('disabled');
      await expect(botao(page)).toHaveAttribute('aria-describedby', 'motivo-da-acao-em-andamento');
      await expect(page.locator('#motivo-da-acao-em-andamento')).toHaveText(
        'Aguarde a ação em andamento terminar.',
      );
      await tabularAte(page, botao(page));
      const antes = catalogo.pedidos();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
      await page.evaluate(
        () =>
          new Promise<void>((resolver) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolver())),
          ),
      );
      expect(catalogo.pedidos()).toBe(antes);
      await conferirAcessibilidade(page);
      expect(catalogo.pedidos()).toBe(antes);
    } finally {
      catalogo.gravadas.liberar();
    }
  });

  test('permite nova requisição depois da gravação', async ({ page }, testInfo) => {
    const catalogo = await prepararFalha(page, testInfo);
    pararAGravacaoDasExigencias(catalogo.gravadas);
    try {
      await gravarExigencias(page, catalogo.gravadas);
      await expect(botao(page)).toHaveAttribute('aria-disabled', 'true');
      const antes = catalogo.pedidos();
      catalogo.gravadas.liberar();
      await expect(botao(page)).not.toHaveAttribute('aria-disabled');
      await expect(botao(page)).not.toHaveAttribute('aria-describedby');
      await botao(page).click();
      await expect.poll(catalogo.pedidos).toBe(antes + 1);
    } finally {
      catalogo.gravadas.liberar();
    }
  });

  test('mantém o botão dentro da tela durante e após a gravação', async ({ page }, testInfo) => {
    const { gravadas } = await prepararFalha(page, testInfo);
    pararAGravacaoDasExigencias(gravadas);
    try {
      await gravarExigencias(page, gravadas);
      await expect(botao(page)).toHaveAttribute('aria-disabled', 'true');
      await conferirTela(page);
    } finally {
      gravadas.liberar();
    }
    await expect(botao(page)).not.toHaveAttribute('aria-disabled');
    await conferirTela(page);
  });

  test('mantém o botão sem corte e sem rolagem horizontal com zoom de 200%', async ({
    page,
  }, testInfo) => {
    const { gravadas } = await prepararFalha(page, testInfo);
    await ampliarPara200PorCento(page);
    pararAGravacaoDasExigencias(gravadas);
    try {
      await gravarExigencias(page, gravadas);
      await expect(botao(page)).toHaveAttribute('aria-disabled', 'true');
      await conferirTela(page);
      expect(await textosCortados(page.locator('sel-arquivo-aceito'))).toEqual([]);
    } finally {
      gravadas.liberar();
    }
  });
});
