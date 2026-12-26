import { expect, test, type Locator, type Page } from '@playwright/test';
import { PDF_MINIMO } from '@uniplus/shared-e2e';
import { conferirBotaoDeAnexar } from '../support/botao-de-anexar';
import { conferirNoCartao, noCartao } from '../support/cartao-de-documento';
import {
  abrirFormularioDaFamilia,
  type DocumentoDaFamilia,
} from '../support/familia-na-convocacao-simulada';
import {
  conferirAcessibilidadeELargura,
  prepararAparelho,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const SECAO_DOS_DOCUMENTOS = 'Documentação complementar';
const ULTIMA_SECAO = 'Declarações finais';
const MARINA = { id: 'marina', nome: 'Marina Exemplo' };
const CONTRACHEQUE = 'Contracheque — Marina Exemplo';
const IDENTIDADE = 'Identidade — Marina Exemplo';
const DOCUMENTOS: DocumentoDaFamilia[] = [
  { nome: 'Identidade', pessoa: MARINA, arquivos: 1 },
  { nome: 'Contracheque', pessoa: MARINA },
  { nome: 'Laudo médico', facultativo: true },
];
const DECLARACAO_DE_RENDA = 'Declaração de renda';
/** O extrato já enviado atende o conjunto, e a declaração fica dispensada. */
const CONJUNTO_DA_RENDA: DocumentoDaFamilia[] = [
  { nome: 'Extrato bancário', conjunto: 'renda', arquivos: 1 },
  { nome: DECLARACAO_DE_RENDA, conjunto: 'renda' },
];
const SITUACOES = ['Pendente', 'Enviado', 'Não é preciso enviar'];
/** A situação de cada um dos cartões quando a página abre. */
const SITUACAO_AO_ABRIR: Readonly<Record<string, string>> = {
  [IDENTIDADE]: 'Enviado',
  [CONTRACHEQUE]: 'Pendente',
  'Laudo médico': 'Pendente',
  'Extrato bancário': 'Enviado',
  [DECLARACAO_DE_RENDA]: 'Não é preciso enviar',
};

/** O passo dos documentos no indicador, cujo nome diz a situação dele a quem usa leitor de tela. */
const passoDosDocumentos = (page: Page): Locator =>
  page
    .getByRole('navigation', { name: 'Seções do formulário' })
    .getByRole('button', { name: SECAO_DOS_DOCUMENTOS });
const tituloDaSecao = (page: Page, secao: string): Locator =>
  page.getByRole('heading', { level: 3, name: secao });
const faltaUm = (page: Page): Locator =>
  page.getByText('Falta enviar 1 documento', { exact: true });
const avancar = (page: Page): Locator =>
  page.getByRole('button', { name: `Avançar para ${ULTIMA_SECAO}` });

async function abrirNosDocumentos(page: Page, documentos = DOCUMENTOS): Promise<void> {
  await prepararAparelho(page, DURANTE_O_PRAZO, 1280);
  await abrirFormularioDaFamilia(page, [MARINA], documentos);
  const ate = TITULOS_DAS_SECOES.indexOf(SECAO_DOS_DOCUMENTOS);
  for (const secao of TITULOS_DAS_SECOES.slice(1, ate + 1))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
  await expect(tituloDaSecao(page, SECAO_DOS_DOCUMENTOS)).toBeVisible();
}

async function anexar(page: Page, documento: string, nome: string): Promise<void> {
  await page
    .locator('ui-file-upload')
    .filter({ has: page.getByRole('button', { name: `Enviar ${documento}` }) })
    .locator('input[type="file"]')
    .setInputFiles({ name: nome, mimeType: 'application/pdf', buffer: PDF_MINIMO });
}

async function conferirQueParouNosDocumentos(page: Page): Promise<void> {
  await expect(tituloDaSecao(page, SECAO_DOS_DOCUMENTOS)).toBeVisible();
  await expect(faltaUm(page)).toBeVisible();
  await expect(page.getByRole('button', { name: CONTRACHEQUE, exact: true })).toBeVisible();
  await expect(passoDosDocumentos(page)).toHaveAccessibleName(/\(com documento por enviar\)/);
  await expect(passoDosDocumentos(page)).not.toHaveAccessibleName(/concluída/);
}

test('com obrigatório faltando, «avançar» para na seção, que não fica concluída', async ({
  page,
}) => {
  await abrirNosDocumentos(page);

  await avancar(page).click();

  await conferirQueParouNosDocumentos(page);
  await expect(tituloDaSecao(page, ULTIMA_SECAO)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: CONTRACHEQUE, exact: true })).toBeFocused();
  await conferirAcessibilidadeELargura(page);
});

/** A situação do cartão aparece uma única vez, e nenhuma das outras. */
async function conferirSituacao(page: Page, documento: string, situacao: string): Promise<void> {
  await conferirNoCartao(page, documento, situacao);
  for (const outra of SITUACOES.filter((texto) => texto !== situacao))
    await expect(noCartao(page, documento, outra)).toHaveCount(0);
}

async function conferirCartoes(
  page: Page,
  situacoes: Readonly<Record<string, string>>,
): Promise<void> {
  for (const [documento, situacao] of Object.entries(situacoes))
    await conferirSituacao(page, documento, situacao);
}

test('o aviso do que falta e a situação de cada cartão cabem em 320 px e são acessíveis', async ({
  page,
}) => {
  await abrirNosDocumentos(page, [...DOCUMENTOS, ...CONJUNTO_DA_RENDA]);
  await avancar(page).click();
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(faltaUm(page)).toBeVisible();
  await conferirBotaoDeAnexar(
    page.getByRole('button', { name: `Enviar ${CONTRACHEQUE}` }),
    new RegExp(`^Enviar ${CONTRACHEQUE}.*Anexar arquivo`),
  );
  await conferirCartoes(page, SITUACAO_AO_ABRIR);
  await conferirAcessibilidadeELargura(page);

  await anexar(page, CONTRACHEQUE, 'contracheque.pdf');
  await conferirCartoes(page, { ...SITUACAO_AO_ABRIR, [CONTRACHEQUE]: 'Enviado' });
  await conferirAcessibilidadeELargura(page);
});

test('o indicador de seções também não passa da seção com obrigatório faltando', async ({
  page,
}) => {
  await abrirNosDocumentos(page);

  await page
    .getByRole('navigation', { name: 'Seções do formulário' })
    .getByRole('button', { name: ULTIMA_SECAO })
    .click();

  await conferirQueParouNosDocumentos(page);
  await expect(tituloDaSecao(page, ULTIMA_SECAO)).toHaveCount(0);
});

test('anexado o obrigatório, a seção conclui mesmo sem o facultativo, e remover desfaz', async ({
  page,
}) => {
  await abrirNosDocumentos(page);
  await avancar(page).click();
  await expect(faltaUm(page)).toBeVisible();

  await anexar(page, CONTRACHEQUE, 'contracheque.pdf');
  await expect(faltaUm(page)).toHaveCount(0);
  await avancar(page).click();
  await expect(tituloDaSecao(page, ULTIMA_SECAO)).toBeFocused();
  await expect(passoDosDocumentos(page)).toHaveAccessibleName(/\(concluída\)/);

  await page.getByRole('button', { name: `Voltar para ${SECAO_DOS_DOCUMENTOS}` }).click();
  await page
    .getByRole('list', { name: `Arquivos: ${CONTRACHEQUE}` })
    .getByRole('button', { name: /^Remover/ })
    .click();
  await conferirQueParouNosDocumentos(page);
});

test('com o obrigatório atendido, um arquivo a mais em verificação não segura a seção', async ({
  page,
}) => {
  await abrirNosDocumentos(page, [
    { nome: 'Identidade', pessoa: MARINA, arquivos: 1, verificacaoDemorada: true },
    { nome: 'Contracheque', pessoa: MARINA, arquivos: 1 },
  ]);
  await anexar(page, IDENTIDADE, 'identidade-verso.pdf');
  await expect(page.getByRole('list', { name: `Arquivos: ${IDENTIDADE}` })).toContainText(
    'Arquivo em verificação',
  );

  await avancar(page).click();

  await expect(tituloDaSecao(page, ULTIMA_SECAO)).toBeFocused();
  await expect(passoDosDocumentos(page)).toHaveAccessibleName(/\(concluída\)/);
});
