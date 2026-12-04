import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { elementosCobertos } from '@uniplus/shared-e2e';
import { bancaDaFaseDoServidor, idDaBancaGravada } from '../fixtures/cronograma-do-servidor';
import { ID_DO_TIPO_HETEROIDENTIFICACAO, tipoDoCatalogo } from '../fixtures/tipos-de-banca';
import { novoServidorDasBancas } from '../support/api-das-bancas';
import { abrirAFase, abrirOCronogramaDasBancas } from '../support/passo-das-bancas';

const CODIGO = 'uniplus.selecao.configuracao_do_recurso_da_fase.prazo_em_fracao_de_dia_util';
const MENSAGEM = 'O prazo em dias úteis não admite fração de dia.';

async function prepararRecusaDoPrazo(page: Page, info: TestInfo): Promise<void> {
  const banca = bancaDaFaseDoServidor(tipoDoCatalogo(ID_DO_TIPO_HETEROIDENTIFICACAO), {
    id: idDaBancaGravada(1),
  });
  const servidor = novoServidorDasBancas({ bancasDaFase: [banca] });
  servidor.recusaDaGravacao.fases = [
    { field: 'fases[0].regraRecurso.prazoValor', code: CODIGO, message: MENSAGEM },
  ];
  await abrirOCronogramaDasBancas(page, info, servidor);
  await abrirAFase(page);
  await page.getByRole('button', { name: /Gravar e avançar/ }).click();
}

async function conferirRecusaSemCobertura(page: Page, info: TestInfo): Promise<void> {
  const recusa = page.locator('sel-recusas-do-campo').filter({ hasText: MENSAGEM });
  await expect(recusa.filter({ hasText: CODIGO }).first()).toBeVisible();
  await recusa.last().scrollIntoViewIfNeeded();
  expect(await elementosCobertos(page, 'main.page')).toEqual([]);
  await page.screenshot({ path: info.outputPath('recusa.png') });
}

async function conferirRodapeSemCobertura(page: Page, info: TestInfo): Promise<void> {
  await page.locator('main.page').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(page.locator('.wiz-footer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Voltar ao topo do conteúdo' })).toBeVisible();
  expect(await elementosCobertos(page, 'main.page')).toEqual([]);
  await page.screenshot({ path: info.outputPath('rodape.png') });
}

test('recusa e ações do cronograma ficam livres dos botões flutuantes @ds', async ({
  page,
}, info) => {
  await prepararRecusaDoPrazo(page, info);
  await expect(page.locator('[vw-access-button]')).toBeVisible();
  await conferirRecusaSemCobertura(page, info);
  await conferirRodapeSemCobertura(page, info);
});
