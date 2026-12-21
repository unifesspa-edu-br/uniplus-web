import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import {
  novoServidorDasBancas,
  type ErroDaApi,
  type ServidorDasBancas,
} from '../support/api-das-bancas';
import {
  abrirOCronogramaDasBancas,
  conferirAcessibilidadeDaTela,
} from '../support/passo-das-bancas';
import {
  invasaoDaBarraDeEtapas,
  invasaoDoRodape,
  medirTransbordoHorizontal,
} from '../support/rolagem-do-editor';

const DETALHE = 'O prazo de inscrição precisa terminar antes do início da fase seguinte.';
const TITULO = 'Não foi possível gravar o cronograma';
const CODIGO = 'uniplus.selecao.cronograma.prazo_invalido';
const REFERENCIA = '00000000000000000000000000000001';

async function abrirComRecusa(page: Page, testInfo: TestInfo, status: number, erros?: ErroDaApi[]) {
  const servidor = novoServidorDasBancas();
  if (erros === undefined) {
    servidor.recusaDaGravacao.fasesSemCausas = {
      status,
      code: CODIGO,
      title: TITULO,
      detail: DETALHE,
    };
  } else {
    servidor.recusaDaGravacao.fases = erros;
  }
  await abrirOCronogramaDasBancas(page, testInfo, servidor);
  await page.getByRole('button', { name: /Gravar e avançar/ }).click();
  return servidor;
}

const caixa = (page: Page): Locator => page.locator('sel-resumo-do-erro-do-passo .step-error');

async function conferirEnvio(servidor: ServidorDasBancas): Promise<void> {
  expect(servidor.fasesEnviadas).toHaveLength(1);
  expect(servidor.fasesEnviadas[0][0]).toEqual(
    expect.objectContaining({
      tipoFaseId: servidor.fase.tipoFase.origemId,
      unidadeResponsavelId: servidor.fase.cronograma.unidadeResponsavel?.origemId,
      bancasRequeridas: [],
    }),
  );
}

// Caixa mais alta que o espaço livre fica alinhada ao topo, e a página a percorre.
async function conferirPosicao(page: Page, aviso: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const sobBarra = await invasaoDaBarraDeEtapas(aviso);
      const sobRodape = await invasaoDoRodape(aviso);
      return sobBarra <= 1 && (sobRodape <= 1 || Math.abs(sobBarra) <= 1);
    })
    .toBe(true);
  const caixa = await aviso.boundingBox();
  expect(caixa?.x).toBeGreaterThanOrEqual(0);
  expect((caixa?.x ?? 0) + (caixa?.width ?? 0)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  );
}

test.describe('Recusa da gravação do cronograma — matriz DS @ds', () => {
  test('mostra o motivo da recusa sem causas e mantém a caixa visível', async ({
    page,
  }, testInfo) => {
    const servidor = await abrirComRecusa(page, testInfo, 422);
    const aviso = page.getByRole('group', { name: 'Há 1 erro no formulário', exact: true });
    await expect(aviso).toContainText(DETALHE);
    await expect(aviso).toContainText(CODIGO);
    await expect(aviso).toContainText(REFERENCIA);
    await conferirPosicao(page, aviso);
    expect(await medirTransbordoHorizontal(page)).toEqual({ documento: 0, areaDeTrabalho: 0 });
    await conferirEnvio(servidor);
  });

  test('a parte de baixo da caixa não fica sob o rodapé ao rolar até o fim', async ({
    page,
  }, testInfo) => {
    await abrirComRecusa(page, testInfo, 422);
    const aviso = page.getByRole('group', { name: 'Há 1 erro no formulário', exact: true });
    await expect(aviso).toContainText(DETALHE);
    await aviso.evaluate(() => {
      const area = document.querySelector('main.page');
      if (area) area.scrollTop = area.scrollHeight;
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect.poll(() => invasaoDoRodape(aviso)).toBeLessThanOrEqual(1);
  });

  test('mostra o título e oculta o detalhe na falha do servidor', async ({ page }, testInfo) => {
    await abrirComRecusa(page, testInfo, 500);
    await expect(caixa(page)).toContainText(TITULO);
    await expect(caixa(page)).not.toContainText(DETALHE);
  });

  test('marca os dois campos recusados, cada um com a própria mensagem', async ({
    page,
  }, testInfo) => {
    const erros = [
      { field: 'fases[0].inicio', code: 'uniplus.inicio', message: 'Confira o início da fase.' },
      { field: 'fases[0].fim', code: 'uniplus.fim', message: 'Confira o fim da fase.' },
    ];
    await abrirComRecusa(page, testInfo, 422, erros);
    for (const erro of erros) {
      const mensagem = page.locator('sel-recusas-do-campo').filter({ hasText: erro.message });
      await expect(mensagem).toBeVisible();
      const identificador = await mensagem.getAttribute('id');
      await expect(
        page.locator(`[aria-invalid="true"][aria-describedby~="${identificador}"]`),
      ).toBeVisible();
    }
  });

  test('mantém a recusa acessível e mostra o contorno ao receber foco', async ({
    page,
  }, testInfo) => {
    await abrirComRecusa(page, testInfo, 422);
    const aviso = caixa(page);
    await conferirAcessibilidadeDaTela(page);
    await page.keyboard.press('Shift');
    await aviso.focus();
    await expect(aviso).toHaveJSProperty('tabIndex', -1);
    expect(
      await aviso.evaluate((elemento) => {
        const estilo = getComputedStyle(elemento);
        return (
          elemento.matches(':focus-visible') &&
          estilo.outlineStyle !== 'none' &&
          estilo.outlineWidth !== '0px'
        );
      }),
    ).toBe(true);
  });
});
