import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  aprovarCatalogoInicial,
  chamarApi,
  entrarComoPersona,
  OPERADOR_DO_ROTEIRO,
  prepararAcessosDaSimulacao,
} from '@uniplus/shared-e2e';
import { novoRascunhoParaATela } from '../fixtures/cenario-da-projecao';
import {
  enviarDocumentosExigidos,
  formularioDeInscricao,
  gravarFormulario,
  lerDocumentosExigidos,
  nomeDoTipoDeDocumento,
  regraDoDocumento,
  tipoDeDocumentoDoCatalogo,
} from '../support/api-dos-documentos-exigidos';
import { irAoPasso } from '../support/navega-passo';
import {
  abrirOAssistente,
  abrirOsCamposDoDocumento,
  gravarEAvancar,
} from '../support/passos-dos-documentos-na-ordem';

/**
 * Duas exigências do mesmo documento com um envio só, pela tela e contra a API real: a escolha é
 * gravada, a tela a relê e uma gravação seguinte não a desfaz.
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const TIPO_DO_DOCUMENTO = 'HISTORICO_ENSINO_MEDIO';
const FASE = 'HABILITACAO';
const PERGUNTA = 'Como a pessoa envia este documento?';

test.beforeAll(async () => {
  test.setTimeout(900_000);
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
});

async function faseDeHabilitacao(processoId: string): Promise<string> {
  const resposta = await chamarApi<{ cronogramaFases: { id: string; codigo: string }[] }>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `/api/selecao/processos-seletivos/${processoId}`,
  );
  const fase = resposta.corpo.cronogramaFases.find((item) => item.codigo === FASE);
  if (!fase) throw new Error('O rascunho não tem a fase de habilitação.');
  return fase.id;
}

async function processoComDuasExigencias(): Promise<string> {
  const { processoId } = await novoRascunhoParaATela(`E2E um envio em duas ${Date.now()}`);
  const faseId = await faseDeHabilitacao(processoId);
  const formulario = await gravarFormulario(processoId, FASE, formularioDeInscricao(faseId));
  expect(formulario.status, JSON.stringify(formulario.corpo)).toBeLessThan(300);
  const tipo = await tipoDeDocumentoDoCatalogo(TIPO_DO_DOCUMENTO);
  const regra = regraDoDocumento(tipo, faseId, FASE);
  const gravadas = await enviarDocumentosExigidos(processoId, [regra, regra]);
  expect(gravadas.status, JSON.stringify(gravadas.corpo)).toBeLessThan(300);
  return processoId;
}

async function abrirASegundaExigencia(page: Page, testInfo: TestInfo, nome: string) {
  await irAoPasso(page, 'Cronograma', testInfo);
  const fase = page.locator('.fase-alternar').filter({ hasText: 'Habilitação' }).first();
  if ((await fase.getAttribute('aria-expanded')) !== 'true') await fase.click();
  await abrirOsCamposDoDocumento(page, `${nome} (2º de 2)`);
  return page.getByLabel(PERGUNTA);
}

async function vinculos(processoId: string): Promise<(string | null | undefined)[]> {
  const gravadas = await lerDocumentosExigidos(processoId);
  return gravadas.map((item) => item.exigenciaDeEnvioChave ?? null);
}

test('a escolha do envio é gravada, relida e conservada', async ({ browser }, testInfo) => {
  const processoId = await processoComDuasExigencias();
  const nome = await nomeDoTipoDeDocumento(TIPO_DO_DOCUMENTO);
  const [primeira] = await lerDocumentosExigidos(processoId);
  const page = await entrarComoPersona(browser, APP, OPERADOR_DO_ROTEIRO, '/processo-seletivo');
  await abrirOAssistente(page, processoId);

  const escolha = await abrirASegundaExigencia(page, testInfo, nome);
  await escolha.selectOption({ label: `Usa o arquivo enviado em ${nome} (1º de 2)` });
  await expect(page.getByText('Formatos, tamanho e quantidade são os de')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('escolha-do-envio.png'), fullPage: true });
  await gravarEAvancar(page);
  await expect.poll(() => vinculos(processoId)).toContain(primeira.chave);

  await abrirOAssistente(page, processoId);
  const relida = await abrirASegundaExigencia(page, testInfo, nome);
  await expect(relida).toHaveValue(primeira.chave);
  await page.getByLabel('Norma que exige o documento').first().fill('Edital sintético revisado');
  await gravarEAvancar(page);
  await expect.poll(() => vinculos(processoId)).toContain(primeira.chave);
});
