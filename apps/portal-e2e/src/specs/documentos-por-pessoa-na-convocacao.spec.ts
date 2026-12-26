import { expect, test, type Locator, type Page } from '@playwright/test';
import { PDF_MINIMO } from '@uniplus/shared-e2e';
import {
  abrirFormularioDaFamilia,
  AVISO_DOS_DOCUMENTOS,
  type DocumentoDaFamilia,
  type PessoaDaFamilia,
} from '../support/familia-na-convocacao-simulada';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  prepararAparelho,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const SECAO_DOS_DOCUMENTOS = 'Documentação complementar';
const ULTIMA_SECAO = 'Declarações finais';
const NOME_LONGO =
  'Maria Antonieta Aparecida dos Santos Albuquerque de Vasconcelos Figueiredo Cavalcanti Exemplo';

const pessoa = (id: string, nome: string): PessoaDaFamilia => ({ id, nome });
const MARINA = pessoa('marina', 'Marina Exemplo');
const CAIO = pessoa('caio', 'Caio Exemplo');
const LONGA = pessoa('longa', NOME_LONGO);
const SEIS_PESSOAS = [
  MARINA,
  CAIO,
  LONGA,
  pessoa('rafa', 'Rafa Exemplo'),
  pessoa('lia', 'Lia Exemplo'),
  pessoa('davi', 'Davi Exemplo'),
];
const DA_MARINA = [
  'Identidade',
  'CPF',
  'Contracheque',
  'Extrato bancário',
  'Declaração de imposto de renda',
  'Carteira de trabalho',
  'Comprovante de residência',
];
const DOCUMENTOS: DocumentoDaFamilia[] = [
  { nome: 'Foto' },
  ...DA_MARINA.map((nome, i) => ({ nome, pessoa: MARINA, arquivos: i < 4 ? 1 : 0 })),
  { nome: 'Identidade', pessoa: CAIO },
  { nome: 'Contracheque', pessoa: CAIO },
  ...SEIS_PESSOAS.slice(2).map((p) => ({ nome: 'Identidade', pessoa: p })),
];

const bloco = (page: Page, titulo: string): Locator =>
  page.getByRole('button', { name: titulo, exact: true });
const blocos = (page: Page): Locator => page.locator('ui-recolhivel button[aria-expanded]');
const documento = (page: Page, nome: string): Locator =>
  page.getByRole('heading', { name: nome, exact: true });

async function irAosDocumentos(page: Page): Promise<void> {
  const ate = TITULOS_DAS_SECOES.indexOf(SECAO_DOS_DOCUMENTOS);
  for (const secao of TITULOS_DAS_SECOES.slice(1, ate + 1))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
  await expect(page.getByRole('heading', { level: 3, name: SECAO_DOS_DOCUMENTOS })).toBeVisible();
}

async function abrirNosDocumentos(page: Page): Promise<void> {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioDaFamilia(page, SEIS_PESSOAS, DOCUMENTOS);
  await irAosDocumentos(page);
}

const campoDoArquivo = (page: Page, nome: string): Locator =>
  page
    .locator('ui-file-upload')
    .filter({ has: page.getByRole('button', { name: `Enviar ${nome}` }) })
    .locator('input[type="file"]');

const PDF = { name: 'documento.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO };

/** A altura do topo na página; falha quando o elemento não está na tela. */
async function topoDe(alvo: Locator): Promise<number> {
  const caixa = await alvo.boundingBox();
  expect(caixa).not.toBeNull();
  return (caixa as { y: number }).y;
}

test('cada pessoa tem um bloco com a contagem, e o documento sem pessoa vem antes, em 320 px', async ({
  page,
}) => {
  await abrirNosDocumentos(page);

  await expect(blocos(page)).toHaveText([
    'Marina Exemplo: faltam 3 de 7',
    'Caio Exemplo: faltam 2 de 2',
    `${NOME_LONGO}: falta 1 de 1`,
    'Rafa Exemplo: falta 1 de 1',
    'Lia Exemplo: falta 1 de 1',
    'Davi Exemplo: falta 1 de 1',
  ]);
  for (const titulo of await blocos(page).all())
    await expect(titulo).toHaveAttribute('aria-expanded', 'false');
  await expect(documento(page, 'Foto')).toBeVisible();
  await expect(page.locator('ui-recolhivel').filter({ has: documento(page, 'Foto') })).toHaveCount(
    0,
  );
  expect(await topoDe(documento(page, 'Foto'))).toBeLessThan(await topoDe(blocos(page).first()));
  await conferirAcessibilidadeELargura(page);
});

const TELAS = [
  { onde: 'em 320 px', largura: 320 },
  { onde: 'no computador', largura: 1280 },
];

for (const { onde, largura } of TELAS)
  test(`com todos os blocos abertos, mostra cada documento e o aviso de cada pessoa, ${onde}`, async ({
    page,
  }) => {
    await abrirNosDocumentos(page);
    await expect(blocos(page)).toHaveCount(SEIS_PESSOAS.length);

    for (const titulo of await blocos(page).all()) await titulo.click();
    await page.setViewportSize({ width: largura, height: 720 });
    await expect(page.locator('insc-envio-do-documento')).toHaveCount(DOCUMENTOS.length);
    await expect(page.locator('ui-recolhivel').getByText(AVISO_DOS_DOCUMENTOS)).toHaveCount(6);
    await conferirAcessibilidadeELargura(page);
  });

test('o bloco abre e fecha só pelo teclado e diz se está aberto', async ({ page }) => {
  await abrirNosDocumentos(page);
  const marina = bloco(page, 'Marina Exemplo: faltam 3 de 7');
  await avancarComTabAte(page, marina);

  await page.keyboard.press('Enter');
  await expect(marina).toHaveAttribute('aria-expanded', 'true');
  await expect(documento(page, 'Contracheque — Marina Exemplo')).toBeVisible();
  await expect(marina).toBeFocused();

  await page.keyboard.press('Space');
  await expect(marina).toHaveAttribute('aria-expanded', 'false');
  await expect(documento(page, 'Contracheque — Marina Exemplo')).toBeHidden();
  await expect(marina).toBeFocused();
});

test('a contagem do título muda ao anexar e ao remover, e o bloco continua aberto', async ({
  page,
}) => {
  await abrirNosDocumentos(page);
  await bloco(page, 'Marina Exemplo: faltam 3 de 7').click();
  const nome = 'Carteira de trabalho — Marina Exemplo';

  await campoDoArquivo(page, nome).setInputFiles(PDF);
  await expect(bloco(page, 'Marina Exemplo: faltam 2 de 7')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(bloco(page, 'Caio Exemplo: faltam 2 de 2')).toBeVisible();

  const arquivos = page.getByRole('list', { name: `Arquivos: ${nome}` });
  await arquivos.getByRole('button', { name: /^Remover/ }).click();
  await expect(bloco(page, 'Marina Exemplo: faltam 3 de 7')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('o item da lista do que falta abre o bloco da pessoa e leva o foco ao documento, em 320 px', async ({
  page,
}) => {
  await abrirNosDocumentos(page);
  await page.getByRole('button', { name: `Avançar para ${ULTIMA_SECAO}` }).click();
  await expect(page.getByText('Faltam enviar 10 documentos', { exact: true })).toBeVisible();
  const caio = bloco(page, 'Caio Exemplo: faltam 2 de 2');
  await expect(caio).toHaveAttribute('aria-expanded', 'false');

  const item = page.getByRole('button', { name: 'Contracheque — Caio Exemplo', exact: true });
  await item.press('Enter');

  await expect(caio).toHaveAttribute('aria-expanded', 'true');
  await expect(documento(page, 'Contracheque — Caio Exemplo')).toBeFocused();
  await expect(bloco(page, 'Marina Exemplo: faltam 3 de 7')).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await conferirAcessibilidadeELargura(page);
});
