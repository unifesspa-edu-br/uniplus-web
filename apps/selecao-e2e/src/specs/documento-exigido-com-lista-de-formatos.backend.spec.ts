import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import {
  aprovarCatalogoInicial,
  criarProcessoComDocumentosNaInscricao,
  entrarComoPersona,
  OPERADOR_DO_ROTEIRO,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  prepararAcessosDaSimulacao,
  type DocumentoExigidoAjustado,
} from '@uniplus/shared-e2e';
import { novoRascunhoParaATela } from '../fixtures/cenario-da-projecao';
import {
  enviarDocumentosExigidos,
  FORMULARIO_DE_INSCRICAO,
  formularioDeInscricao,
  gravarFormulario,
  nomeDoTipoDeDocumento,
  regraDoDocumento,
  tipoDeDocumentoDoCatalogo,
  type RegraEnviada,
} from '../support/api-dos-documentos-exigidos';
import { irAoPasso } from '../support/navega-passo';
import {
  abrirAFaseDeInscricao,
  abrirOAssistente,
  abrirOsCamposDoDocumento,
  gravarEAvancar,
} from '../support/passos-dos-documentos-na-ordem';

/**
 * Roda com `E2E_BACKEND_REAL=1`, a stack da uniplus-api no ar e `E2E_ROTEIRO_DO_PROCESSO`
 * apontando para `scripts/roteiro-processo-teste-inscricao.sh` da API.
 * `E2E_BACKEND_REAL=1 npx nx e2e selecao-e2e --project=selecao-backend-real`
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const TIPO = 'HISTORICO_ENSINO_MEDIO';
const FORMATOS = [
  { formato: 'PDF', tamanhoMaximoBytesMax: 10485760 },
  { formato: 'JPEG', tamanhoMaximoBytesMax: 5242880 },
] satisfies DocumentoExigidoAjustado['formatosPermitidos'];
let nomeDocumento = '';
let tipoDocumentoId = '';

test.beforeAll(async () => {
  test.setTimeout(900_000);
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
  nomeDocumento = await nomeDoTipoDeDocumento(TIPO);
  tipoDocumentoId = await tipoDeDocumentoDoCatalogo(TIPO);
});

function criarPublicado(): Promise<string> {
  return criarProcessoComDocumentosNaInscricao({
    nome: 'E2E formatos aceitos',
    identificador: 'e2e-formatos-aceitos',
    documentos: [
      {
        codigoDoTipo: TIPO,
        faseCodigo: 'INSCRICAO',
        formularioCodigo: FORMULARIO_DE_INSCRICAO,
        formatosPermitidos: FORMATOS,
      },
    ],
  });
}

async function criarRascunho(): Promise<string> {
  const { processoId, faseDeInscricaoId } = await novoRascunhoParaATela(
    `E2E formatos aceitos ${Date.now()}`,
  );
  const formulario = await gravarFormulario(
    processoId,
    FORMULARIO_DE_INSCRICAO,
    formularioDeInscricao(faseDeInscricaoId),
  );
  expect(formulario.status).toBe(204);
  await gravarDocumentoComFormatos(processoId, faseDeInscricaoId);
  return processoId;
}

async function gravarDocumentoComFormatos(processoId: string, faseDeInscricaoId: string) {
  const regra = regraDoDocumento(tipoDocumentoId, faseDeInscricaoId, FORMULARIO_DE_INSCRICAO);
  if (!regra.documento) throw new Error('Regra sem documento.');
  const documento = {
    ...regra.documento,
    requisitos: {
      ...regra.documento.requisitos,
      formatosPermitidos: FORMATOS,
    },
  };
  expect((await enviarDocumentosExigidos(processoId, [{ ...regra, documento }])).status).toBe(204);
}

async function abrirProcesso(
  browser: Browser,
  id: string,
): Promise<{ page: Page; erros: string[] }> {
  const page = await entrarComoPersona(browser, APP, OPERADOR_DO_ROTEIRO, '/processo-seletivo');
  page.setDefaultTimeout(10_000);
  const erros: string[] = [];
  page.on('console', (mensagem) => {
    if (mensagem.type() === 'error') erros.push(mensagem.text());
  });
  page.on('pageerror', (erro) => erros.push(erro.message));
  await abrirOAssistente(page, id);
  await conferirLeitura(page);
  return { page, erros };
}

async function conferirLeitura(page: Page): Promise<void> {
  await expect(page.getByText('Carregando o processo seletivo…')).toBeHidden();
  await expect(page.locator('.ps-estado')).toHaveCount(0);
}

async function abrirCronograma(page: Page, info: TestInfo): Promise<void> {
  await irAoPasso(page, 'Cronograma', info);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Passo 5: Cronograma, fases e etapas' }),
  ).toBeVisible();
}

async function conferirEditor(page: Page): Promise<void> {
  await abrirOsCamposDoDocumento(page, nomeDocumento);
  const campos = page
    .locator('.doc-conferencia__campos')
    .filter({ has: page.getByRole('group', { name: 'Formatos aceitos' }) });
  await expect(campos).toHaveCount(1);
  await expect(campos.getByLabel('Somente estes formatos')).toBeChecked();
  await expect(campos.getByLabel('PDF', { exact: true })).toBeChecked();
  await expect(campos.getByLabel('JPEG', { exact: true })).toBeChecked();
  await expect(campos.getByLabel('Tamanho máximo para PDF (MB), opcional')).toHaveValue('10');
  await expect(campos.getByLabel('Tamanho máximo para JPEG (MB), opcional')).toHaveValue('5');
}

function conferirPedido(corpo: unknown): void {
  expect(Array.isArray(corpo)).toBe(true);
  const regra = (corpo as RegraEnviada[]).find(
    (item) =>
      item.documento?.tipoDocumento.id === tipoDocumentoId &&
      item.documento.momento.formularioCodigo === FORMULARIO_DE_INSCRICAO,
  );
  expect(regra, 'Documento de histórico da inscrição no PUT').toBeDefined();
  expect(regra?.documento?.requisitos.formatosPermitidos).toEqual(expect.arrayContaining(FORMATOS));
  expect(regra?.documento?.requisitos.formatosPermitidos).toHaveLength(2);
}

async function gravarSemAlterar(page: Page, id: string): Promise<void> {
  const botao = page.getByRole('button', { name: 'Gravar e avançar', exact: true });
  await expect(botao).toBeVisible();
  await expect(botao).toBeEnabled();
  const resposta = page.waitForResponse(
    (r) =>
      r.request().method() === 'PUT' &&
      new URL(r.url()).pathname === `/api/selecao/processos-seletivos/${id}/documentos-exigidos`,
    { timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS },
  );
  await gravarEAvancar(page);
  const gravacao = await resposta;
  conferirPedido(gravacao.request().postDataJSON() as unknown);
  expect(gravacao.ok(), `PUT de documentos exigidos respondeu ${gravacao.status()}`).toBe(true);
}

async function conferirConsulta(page: Page): Promise<void> {
  const fase = page.locator('sel-fase-em-consulta').filter({
    has: page.getByRole('heading', { level: 2, name: /^\d+\. Inscrição$/i }),
  });
  await expect(fase).toHaveCount(1);
  const detalhe = fase
    .getByRole('group', { name: `Detalhe de ${nomeDocumento}`, exact: true })
    .filter({ hasText: /PDF \(até 10 MB\)/ })
    .filter({ hasText: /JPEG \(até 5 MB\)/ });
  await expect(detalhe).toHaveCount(1);
  await expect(detalhe).toBeVisible();
  await expect(detalhe).toContainText('Arquivo aceito pela exigência publicada');
}

test('publicado abre na gestão e consulta mostra PDF e JPEG com limites', async ({
  browser,
}, info) => {
  test.setTimeout(900_000);
  const id = await criarPublicado();
  const { page, erros } = await abrirProcesso(browser, id);
  try {
    await abrirCronograma(page, info);
    await conferirConsulta(page);
    expect(erros, 'Erros de console ou pageerror').toEqual([]);
  } finally {
    await page.context().close();
  }
});

async function reabrirEConferirEditor(page: Page, id: string, info: TestInfo): Promise<void> {
  await abrirOAssistente(page, id);
  await conferirLeitura(page);
  await abrirAFaseDeInscricao(page, info);
  await conferirEditor(page);
}

test('rascunho grava os formatos em texto e os preserva ao reabrir', async ({ browser }, info) => {
  test.setTimeout(900_000);
  const id = await criarRascunho();
  const { page, erros } = await abrirProcesso(browser, id);
  try {
    await abrirAFaseDeInscricao(page, info);
    await conferirEditor(page);
    await gravarSemAlterar(page, id);
    await reabrirEConferirEditor(page, id, info);
    expect(erros, 'Erros de console ou pageerror').toEqual([]);
  } finally {
    await page.context().close();
  }
});
