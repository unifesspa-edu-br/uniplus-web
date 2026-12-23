import { expect, test, type Page } from '@playwright/test';
import {
  CODIGO_DE_VERIFICACAO,
  MOTIVO_DA_INSCRICAO_CANCELADA,
  MOTIVO_DO_PRAZO_TERMINADO,
  prazoDaLista,
  prazoSomenteLeitura,
} from '../support/recurso-respostas-simuladas';
import { simularApiDoRecurso } from '../support/recurso-api-simulada';
import {
  CAMINHO_DOS_RECURSOS,
  CAMINHO_DO_COMPROVANTE,
  CAMINHO_DO_RECURSO,
  botaoDeEnviar,
  campoDaJustificativa,
  capturar,
  conferirFocoVisivel,
  conferirImpressaoSemCorte,
  conferirSemRolagemHorizontal,
  conferirSemViolacaoDeAcessibilidade,
  entrarEm,
  gravarPdf,
  tabularAte,
} from '../support/recurso-na-tela';
import { instalarPreferencia } from '../support/preferencia-de-acessibilidade';

const TELAS = [
  { nome: 'lista', caminho: CAMINHO_DOS_RECURSOS, titulo: 'Recursos da inscrição', versao: null },
  { nome: 'formulario', caminho: CAMINHO_DO_RECURSO, titulo: 'Apresentar recurso', versao: null },
  {
    nome: 'comprovante',
    caminho: CAMINHO_DO_COMPROVANTE,
    titulo: 'Comprovante do recurso',
    versao: 1,
  },
] as const;

/** Sem espaço nenhum no meio: é o que mais força a largura de uma tela estreita. */
const RESPOSTA_LONGA = Array.from(
  { length: 60 },
  (_, indice) => `Parágrafo ${indice + 1}: peço a revisão da nota atribuída à redação.`,
).join(' ');

async function abrirTela(page: Page, tela: (typeof TELAS)[number]) {
  await simularApiDoRecurso(page, prazoDaLista(tela.versao));
  await entrarEm(page, tela.caminho);
  await expect(page.getByRole('heading', { name: tela.titulo, level: 1 })).toBeVisible();
}

async function conferirSomenteLeitura(page: Page, motivo: string) {
  const main = page.getByRole('main');
  await expect(main).toContainText('Este recurso só pode ser consultado');
  await expect(main).toContainText(motivo);
  await expect(campoDaJustificativa(page)).toHaveCount(0);
  await expect(botaoDeEnviar(page)).toHaveCount(0);
  await conferirSemViolacaoDeAcessibilidade(page);
}

test('depois do prazo, mostra o motivo, a versão que vale e as versões enviadas', async ({
  page,
}) => {
  await simularApiDoRecurso(page, prazoSomenteLeitura(1, MOTIVO_DO_PRAZO_TERMINADO));
  await entrarEm(page, CAMINHO_DOS_RECURSOS);
  await expect(page.getByRole('main')).toContainText(MOTIVO_DO_PRAZO_TERMINADO);
  await tabularAte(page, page.getByRole('link', { name: /^Ver recurso/ }));
  await page.keyboard.press('Enter');

  await conferirSomenteLeitura(page, 'O prazo do recurso terminou. Vale a versão 1, enviada em ');
  await expect(page.getByRole('heading', { name: 'Versões enviadas' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Versão 1' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText(CODIGO_DE_VERIFICACAO.slice(0, 8));
  await capturar(page, 'somente-leitura-prazo');
});

test('a versão anterior abre como substituída, com o conteúdo dela', async ({ page }) => {
  await simularApiDoRecurso(page, prazoSomenteLeitura(2, MOTIVO_DO_PRAZO_TERMINADO));
  await entrarEm(page, CAMINHO_DO_RECURSO);
  await page.getByRole('link', { name: 'Versão 1' }).click();

  const main = page.getByRole('main');
  await expect(main).toContainText('Esta versão foi substituída por outra mais recente.');
  await expect(main).toContainText('Texto gravado na versão 1.');
});

test('com outro impedimento, mostra o motivo informado pela API', async ({ page }) => {
  const codigo = 'uniplus.selecao.recurso.inscricao_cancelada';
  const situacao = prazoSomenteLeitura(null, MOTIVO_DA_INSCRICAO_CANCELADA, codigo);
  await simularApiDoRecurso(page, situacao);
  await entrarEm(page, CAMINHO_DO_RECURSO);

  await conferirSomenteLeitura(page, MOTIVO_DA_INSCRICAO_CANCELADA);
  await expect(page.getByRole('heading', { name: 'Recurso', level: 1, exact: true })).toBeVisible();
  await capturar(page, 'somente-leitura-impedimento');
});

for (const tela of TELAS) {
  test(`${tela.nome}: 320 px e zoom de 200% sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await abrirTela(page, tela);
    await conferirSemRolagemHorizontal(page);
    await conferirSemViolacaoDeAcessibilidade(page);
    await capturar(page, `${tela.nome}-320`);

    // 640 x 360 é o que sobra de uma tela de 1280 x 720 com zoom de 200%.
    await page.setViewportSize({ width: 640, height: 360 });
    await conferirSemRolagemHorizontal(page);
    await expect(page.getByRole('heading', { name: tela.titulo, level: 1 })).toBeVisible();
    await capturar(page, `${tela.nome}-zoom-200`);
  });

  test(`${tela.nome}: tema de contraste e cores forçadas`, async ({ page }) => {
    await instalarPreferencia(page, { tema: 'contrast', fonte: 'default' });
    await abrirTela(page, tela);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast');
    await conferirSemViolacaoDeAcessibilidade(page);
    await capturar(page, `${tela.nome}-contraste`);

    await page.emulateMedia({ forcedColors: 'active' });
    await page.keyboard.press('Tab');
    await conferirFocoVisivel(page.locator(':focus'));
    await capturar(page, `${tela.nome}-cores-forcadas`);
  });
}

test('com zoom de 200%, o botão de enviar é alcançado pelo teclado e fica visível', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await abrirTela(page, TELAS[1]);
  await tabularAte(page, botaoDeEnviar(page));
  await expect(botaoDeEnviar(page)).toBeInViewport();
});

test('a impressão do comprovante traz todo o conteúdo sem cortar', async ({
  page,
  browserName,
}) => {
  const api = await simularApiDoRecurso(page, prazoDaLista(1));
  api.respostaDoComprovante = RESPOSTA_LONGA;
  await entrarEm(page, CAMINHO_DO_COMPROVANTE);
  await expect(page.getByRole('main')).toContainText('Parágrafo 60');
  // Largura útil de uma folha A4 com as margens do documento.
  await page.setViewportSize({ width: 703, height: 1000 });
  await page.emulateMedia({ media: 'print' });

  await expect(page.getByRole('button', { name: 'Imprimir comprovante' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Voltar aos recursos' })).toBeHidden();
  const fim = page.getByText('Este código identifica exatamente o conteúdo');
  await expect(fim).toBeVisible();
  await expect(page.getByText('Parágrafo 60')).toBeVisible();
  await conferirImpressaoSemCorte(fim);
  await conferirSemRolagemHorizontal(page);
  await page.screenshot({ path: 'test-output/recurso/comprovante-impressao.png', fullPage: true });
  await gravarPdf(page, browserName);
});
