import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test';
import { PROCESSO_PUBLICADO_DA_MEDICINA } from '../fixtures/consulta-da-medicina';
import { mockarFormularioDoProcesso } from '../support/api-do-formulario-do-processo';
import { CORS, problema, recusar } from '../support/api-da-unidade-da-fase';
import { conferirCaixaDaRecusa } from '../support/caixa-da-recusa-do-passo';
import { irAoPasso } from '../support/navega-passo';

const processo = PROCESSO_PUBLICADO_DA_MEDICINA;
const posicao = processo.formularios[0].coleta.itens.findIndex((item) => item.dadoCodigo === 'PCD');
const campo = {
  field: `itens[${posicao}].apresentacao.rotulo`,
  code: 'campo',
  message: 'Confira o campo.',
};
const posicaoDaCor = processo.formularios[0].coleta.itens.findIndex(
  (item) => item.dadoCodigo === 'COR_RACA',
);
const outroCampo = {
  field: `itens[${posicaoDaCor}].apresentacao.rotulo`,
  code: 'outro-campo',
  message: 'Confira a cor ou raça.',
};
const geral = { code: 'geral', message: 'Confira o formulário.' };
const nome = 'Formulário "Inscrição — Processo Seletivo de Medicina 2027"';
const textoDoCampo = `${nome} — Dados do certame — Você tem deficiência?: Confira o campo. (código campo)`;

type Causa = { field?: string; code: string; message: string };

async function responderRecusa(route: Route, causas: Causa[]): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  if (route.request().method() !== 'PUT') return route.fallback();
  await recusar(route, problema(422, 'uniplus.validacao', 'Validação', causas));
}

async function preparar(page: Page, causas: Causa[], testInfo: TestInfo): Promise<void> {
  await mockarFormularioDoProcesso(page);
  const rota = new RegExp(
    `/api/selecao/admin/processos-seletivos/${processo.id}/formularios/INSCRICAO/itens$`,
  );
  await page.route(rota, (route) => responderRecusa(route, causas));
  await page.goto(`/processo-seletivo/${processo.id}`);
  await irAoPasso(page, 'Formulários', testInfo);
  await editarOsRotulos(page);
  await page.getByRole('button', { name: /Gravar e avançar/ }).click();
}

async function editarOsRotulos(page: Page): Promise<void> {
  const deficiencia = page.getByRole('article', { name: /Você é pessoa com deficiência/ });
  await deficiencia.getByLabel('Rótulo').fill('Você tem deficiência?');
  await page
    .getByRole('article', { name: /Cor ou raça/ })
    .getByLabel('Rótulo')
    .fill('Qual é sua cor ou raça?');
}

async function conferir(page: Page): Promise<void> {
  const caixa = page.locator('.step-error');
  await conferirCaixaDaRecusa(caixa);
  const artigo = page.getByRole('article', { name: /Você tem deficiência/ });
  await expect(artigo.getByText(campo.message)).toBeVisible();
}

test('lista as causas dos dois campos e a causa geral na ordem recebida', async ({
  page,
}, testInfo) => {
  await preparar(page, [campo, outroCampo, geral], testInfo);
  await expect(page.locator('.step-error').getByRole('listitem')).toHaveText([
    textoDoCampo,
    `${nome} — Dados do certame — Qual é sua cor ou raça?: Confira a cor ou raça. (código outro-campo)`,
    'Confira o formulário. (código geral)',
  ]);
  await conferir(page);
  await expect(
    page.getByRole('article', { name: /Qual é sua cor ou raça/ }).getByText(outroCampo.message),
  ).toBeVisible();
});

test('lista a única causa dirigida ao campo', async ({ page }, testInfo) => {
  await preparar(page, [campo], testInfo);
  await expect(page.locator('.step-error').getByRole('listitem')).toHaveText([textoDoCampo]);
  await conferir(page);
});
