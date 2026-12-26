import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirFormularioDaFamilia,
  type DocumentoDaFamilia,
} from '../support/familia-na-convocacao-simulada';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  prepararAparelho,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const MARINA = { id: 'marina', nome: 'Marina Exemplo' };
const CAIO = { id: 'caio', nome: 'Caio Exemplo' };
const RAFA = { id: 'rafa', nome: 'Rafa Exemplo' };
/** Marina tem dois documentos, um deles com dois arquivos: a pergunta conta documentos. */
const DOCUMENTOS: DocumentoDaFamilia[] = [
  { nome: 'Identidade', pessoa: MARINA, arquivos: 2 },
  { nome: 'Contracheque', pessoa: MARINA, arquivos: 1 },
  { nome: 'Contracheque', pessoa: CAIO, arquivos: 1 },
  { nome: 'Contracheque', pessoa: RAFA },
];

const remover = (page: Page, nome: string): Locator =>
  page.getByRole('button', { name: `Remover ${nome}`, exact: true });
const pergunta = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Remover Marina Exemplo?' });
const pessoas = (page: Page): Locator => page.locator('.formulario-candidato__ocorrencia-titulo');

async function irASecao(page: Page, destino: string): Promise<void> {
  const ate = TITULOS_DAS_SECOES.indexOf(destino);
  for (const secao of TITULOS_DAS_SECOES.slice(1, ate + 1))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
}

async function abrirNaFamilia(page: Page): Promise<void> {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioDaFamilia(page, [MARINA, CAIO, RAFA], DOCUMENTOS);
  await irASecao(page, 'Dados pessoais');
  await expect(pessoas(page)).toHaveText([MARINA.nome, CAIO.nome, RAFA.nome]);
}

async function irDaFamiliaAosDocumentos(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Avançar para Fundamentação/ }).click();
  await page.getByRole('button', { name: 'Avançar para Informações acadêmicas' }).click();
  await page.getByRole('button', { name: 'Avançar para Condições de atendimento' }).click();
  await page.getByRole('button', { name: 'Avançar para Documentação complementar' }).click();
}

test('retirar pessoa com documentos pergunta antes, e Esc desiste sem perder nada, em 320 px', async ({
  page,
}) => {
  await abrirNaFamilia(page);
  await avancarComTabAte(page, remover(page, MARINA.nome));

  await page.keyboard.press('Enter');

  await expect(pergunta(page)).toContainText(
    '2 documentos já anexados de Marina Exemplo deixam de ser enviados com o formulário. ' +
      'Se você incluir a pessoa de novo, terá de anexar os arquivos outra vez.',
  );
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.closest('dialog') != null))
    .toBe(true);
  await conferirAcessibilidadeELargura(page);

  await page.keyboard.press('Escape');
  await expect(pergunta(page)).toBeHidden();
  await expect(remover(page, MARINA.nome)).toBeFocused();
  await expect(pessoas(page)).toHaveText([MARINA.nome, CAIO.nome, RAFA.nome]);
  await irDaFamiliaAosDocumentos(page);
  await expect(
    page.getByRole('button', { name: /^Marina Exemplo: 2 de 2 enviados$/ }),
  ).toBeVisible();
});

test('ao confirmar, saem a pessoa e os documentos dela, e os das outras ficam, em 320 px', async ({
  page,
}) => {
  await abrirNaFamilia(page);
  await remover(page, MARINA.nome).click();

  const confirmar = pergunta(page).getByRole('button', { name: 'Remover', exact: true });
  await avancarComTabAte(page, confirmar);
  await page.keyboard.press('Enter');

  await expect(pessoas(page)).toHaveText([CAIO.nome, RAFA.nome]);
  await expect(page.locator('fieldset > legend')).toBeFocused();
  await conferirAcessibilidadeELargura(page);
  await irDaFamiliaAosDocumentos(page);
  const blocos = page.locator('ui-recolhivel button[aria-expanded]');
  await expect(blocos).toHaveText(['Caio Exemplo: 1 de 1 enviado', 'Rafa Exemplo: falta 1 de 1']);
  await blocos.first().click();
  await expect(
    page.getByRole('list', { name: 'Arquivos: Contracheque — Caio Exemplo' }),
  ).toContainText('Arquivo 1');
  await expect(page.getByRole('list', { name: /Marina Exemplo/ })).toHaveCount(0);
});

test('pessoa sem arquivo anexado sai sem pergunta', async ({ page }) => {
  await abrirNaFamilia(page);

  await remover(page, RAFA.nome).click();

  await expect(pessoas(page)).toHaveText([MARINA.nome, CAIO.nome]);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
