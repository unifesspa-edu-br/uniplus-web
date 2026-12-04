import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { faseDoServidor } from '../fixtures/cronograma-do-servidor';
import {
  ID_DO_PROCESSO_COMPLETO,
  PROCESSO_PUBLICADO_COMPLETO,
  UNIDADE_RESPONSAVEL_DA_FASE,
} from '../fixtures/processo-publicado-completo';
import {
  CORS,
  mockarApi,
  novoCapturado,
  problema,
  recusar,
} from '../support/api-da-unidade-da-fase';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';
import { irAoPasso } from '../support/navega-passo';
import { abrirAFase } from '../support/passo-das-decisoes';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const ID_DA_FASE_CITADA = '01a0d640-0000-7000-8000-0000000000e1';
const MENSAGEM = 'A fase citada como data de referência não está no cronograma.';
const CODIGO = 'uniplus.selecao.referencia_temporal.fase_fora_do_cronograma';
const ROTULO = 'Data de referência dos dados desta fase';
const TIPO = '#fase-COLETA_INSCRICAO-referencia-tipo';
const FASE = '#fase-COLETA_INSCRICAO-referencia-fase';
const ID_RECUSA = 'fase-COLETA_INSCRICAO-referencia-recusa';

function fasesDoCenario() {
  const primeira = novoCapturado(UNIDADE_RESPONSAVEL_DA_FASE).fase;
  const referenciaTemporalDosDados = {
    tipo: { codigo: 'FIM_FASE', rotulo: 'Fim de uma fase' },
    tipoFaseId: ID_DA_FASE_CITADA,
    data: null,
  };
  const citada = faseDoServidor({
    id: ID_DA_FASE_CITADA,
    codigo: 'HABILITACAO',
    tipoFase: { origemId: ID_DA_FASE_CITADA, coletaInscricao: false },
    cronograma: { ordem: 2, unidadeResponsavel: UNIDADE_RESPONSAVEL_DA_FASE },
  });
  return [{ ...primeira, referenciaTemporalDosDados }, citada];
}

function detalheDoCenario() {
  return {
    ...PROCESSO_PUBLICADO_COMPLETO,
    situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
    cronogramaFases: fasesDoCenario(),
    formularios: PROCESSO_PUBLICADO_COMPLETO.formularios.map((formulario) =>
      formulario.codigo === 'RECURSO_HOMOLOGACAO'
        ? { ...formulario, faseId: ID_DA_FASE_CITADA }
        : formulario,
    ),
    atendimentoEspecializado: null,
    regrasDeComprovacao: PROCESSO_PUBLICADO_COMPLETO.regrasDeComprovacao.slice(0, 1),
    classificacao: { ...PROCESSO_PUBLICADO_COMPLETO.classificacao, regrasEliminacao: [] },
  };
}

async function mockarDetalhe(page: Page): Promise<void> {
  const detalhe = detalheDoCenario();
  await page.route(
    new RegExp(`/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}$`),
    async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      await route.fulfill({ json: detalhe, headers: CORS });
    },
  );
}

async function mockarRecusa(page: Page): Promise<void> {
  await page.route('**/cronograma-fases', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    await recusar(
      route,
      problema(422, 'uniplus.validacao', 'Validação', [
        { field: 'fases[0].referenciaTemporalDosDados', code: CODIGO, message: MENSAGEM },
      ]),
    );
  });
}

async function abrirCronograma(page: Page, testInfo: TestInfo): Promise<void> {
  await mockarApi(page, novoCapturado(UNIDADE_RESPONSAVEL_DA_FASE));
  await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  await mockarDetalhe(page);
  await mockarRecusa(page);
  await page.goto(`/processo-seletivo/${ID_DO_PROCESSO_COMPLETO}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await irAoPasso(page, 'Cronograma', testInfo);
  await abrirAFase(page);
}

async function tabularAte(page: Page, destino: Locator): Promise<void> {
  for (let passo = 0; passo < 60; passo++) {
    await page.keyboard.press('Tab');
    if (await destino.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  throw new Error('O Tab não alcançou o campo esperado.');
}

async function estiloDoFoco(campo: Locator): Promise<string[]> {
  return campo.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return [estilo.outlineStyle, estilo.outlineWidth, estilo.outlineColor, estilo.boxShadow];
  });
}

async function capturar(page: Page, testInfo: TestInfo, nome: string): Promise<void> {
  const arquivo = `${testInfo.project.name}-${nome}.png`;
  const diretorio = process.env['CAPTURAS_DIR'];
  if (diretorio !== undefined) mkdirSync(diretorio, { recursive: true });
  const caminho = diretorio === undefined ? testInfo.outputPath(arquivo) : join(diretorio, arquivo);
  await page.screenshot({ path: caminho, fullPage: true });
}

async function conferirFoco(page: Page, testInfo: TestInfo): Promise<void> {
  const campo = page.locator(TIPO);
  await expect(page.getByLabel(ROTULO, { exact: true })).toHaveAttribute('id', TIPO.slice(1));
  await expect(campo).toHaveValue('FIM_FASE');
  const repouso = await estiloDoFoco(campo);
  await tabularAte(page, campo);
  await expect(campo).toBeFocused();
  const foco = await estiloDoFoco(campo);
  expect(foco).not.toEqual(repouso);
  expect((foco[0] !== 'none' && foco[1] !== '0px') || foco[3] !== 'none').toBe(true);
  await capturar(page, testInfo, 'foco');
}

async function mudarFormaPeloTeclado(page: Page): Promise<void> {
  await page.keyboard.press('ArrowUp');
  await expect(page.locator(TIPO)).toHaveValue('INICIO_FASE');
  await tabularAte(page, page.locator(FASE));
  await expect(page.getByLabel('Fase', { exact: true })).toBeFocused();
}

async function conferirRecusa(page: Page, testInfo: TestInfo): Promise<void> {
  const regiao = page.locator(`#${ID_RECUSA}`);
  await expect(regiao).toHaveAttribute('role', 'alert');
  await expect(regiao).toBeEmpty();
  await page.getByRole('button', { name: /Gravar e avançar/ }).click();
  await expect(regiao).toContainText(MENSAGEM);
  await expect(regiao).toContainText(CODIGO);
  await expect(page.locator(TIPO)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator(TIPO)).toHaveAttribute(
    'aria-describedby',
    new RegExp(`\\b${ID_RECUSA}\\b`),
  );
  await regiao.locator('code').evaluate((elemento) => elemento.scrollIntoView({ block: 'center' }));
  await capturar(page, testInfo, 'recusa');
}

async function medirGeometriaDoCodigo(regiao: Locator) {
  return regiao.locator('code').evaluate((codigo) => {
    const alerta = codigo.closest('[role="alert"]');
    if (!alerta) throw new Error('Região da recusa não encontrada.');
    const retangulos = Array.from(codigo.getClientRects());
    return {
      linhas: retangulos.length,
      limite: alerta.getBoundingClientRect().right,
      inicio: alerta.getBoundingClientRect().left,
      esquerda: Math.min(...retangulos.map((retangulo) => retangulo.left)),
      direita: Math.max(...retangulos.map((retangulo) => retangulo.right)),
      larguraDocumento: document.documentElement.scrollWidth,
      larguraTela: window.innerWidth,
    };
  });
}

async function conferirGeometriaDoCodigo(regiao: Locator, testInfo: TestInfo): Promise<void> {
  const medida = await medirGeometriaDoCodigo(regiao);
  expect(medida.linhas).toBeGreaterThan(0);
  expect(medida.direita).toBeLessThanOrEqual(medida.limite + 1);
  expect(medida.esquerda).toBeGreaterThanOrEqual(medida.inicio - 1);
  expect(medida.larguraDocumento).toBeLessThanOrEqual(medida.larguraTela);
  if (testInfo.project.name.startsWith('ds-320-')) expect(medida.linhas).toBeGreaterThan(1);
}

async function conferirCopiaEDescricao(page: Page, regiao: Locator): Promise<void> {
  const copia = await page.evaluate((id) => {
    const codigo = document.querySelector(`#${id} code`);
    const selecao = window.getSelection();
    if (!codigo || !selecao) throw new Error('Código ou seleção não encontrado.');
    selecao.selectAllChildren(codigo);
    const texto = selecao.toString();
    selecao.removeAllRanges();
    return texto;
  }, ID_RECUSA);
  expect(copia).toBe(CODIGO);
  expect(await regiao.ariaSnapshot()).toContain(CODIGO);
}

async function conferirAcessibilidade(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  const medida = await medirTransbordo(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.scroller).toBeLessThanOrEqual(1);
}

test.describe('Recusa do campo: código legível e teclado, matriz DS @ds', () => {
  test('permite usar o teclado e apresenta a recusa acessível', async ({ page }, testInfo) => {
    await abrirCronograma(page, testInfo);
    await conferirFoco(page, testInfo);
    await mudarFormaPeloTeclado(page);
    await conferirRecusa(page, testInfo);
    const regiao = page.locator(`#${ID_RECUSA}`);
    await expect(regiao.locator('code')).toHaveText(CODIGO);
    await conferirGeometriaDoCodigo(regiao, testInfo);
    await conferirCopiaEDescricao(page, regiao);
    await conferirAcessibilidade(page);
  });
});
