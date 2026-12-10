import { conferirDocumento } from '../fixtures/conferencia-do-documento';
import {
  documentoCorrigido,
  escolherDocumentoCorrigido,
} from '../support/importacao-do-documento-corrigido';
import { botaoExcluir, dialogoDeExclusao } from '../support/exclusao-do-rascunho';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { test, expect, type Browser, type Page, type Response } from '@playwright/test';
import { arquivoComTexto } from '../support/arquivo-da-importacao';
import {
  procurarNasPaginas,
  publicarEConferir,
  rascunhos,
} from '../fixtures/publicacao-do-rascunho';
import { acharNaListagem, chamarApi, entrarComoPersona } from '@uniplus/shared-e2e';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';

const PESSOA = 'betina.neves';
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
const ARQUIVO = process.env['E2E_DOCUMENTO_DA_IMPORTACAO'];
const CODIGO = 'uniplus.selecao.documento_da_configuracao.campo_desconhecido';

interface DocumentoDeTeste {
  identificacao: Record<string, unknown>;
  [propriedade: string]: unknown;
}

async function lerDocumento(): Promise<DocumentoDeTeste> {
  if (!ARQUIVO) {
    throw new Error('Informe em E2E_DOCUMENTO_DA_IMPORTACAO o caminho do documento a importar.');
  }
  const documento = JSON.parse(await readFile(ARQUIVO, 'utf8')) as Partial<DocumentoDeTeste>;
  if (!documento.identificacao) {
    throw new Error('O documento precisa conter uma identificação.');
  }
  return documento as DocumentoDeTeste;
}

async function prepararDocumento(): Promise<{ texto: string; nome: string }> {
  const documento = await lerDocumento();
  const identificador = randomUUID();
  const nome = `Teste de ponta a ponta ${identificador}`;
  documento.identificacao['nome'] = nome;
  documento.identificacao['identificadorLegivel'] = `teste-${identificador}`;
  return { texto: JSON.stringify(documento, null, 2), nome };
}

function documentoForaDoFormato(texto: string): string {
  const documento = JSON.parse(texto) as DocumentoDeTeste;
  documento['propriedadeDesconhecida'] = true;
  documento.identificacao['outraPropriedadeDesconhecida'] = true;
  return JSON.stringify(documento, null, 2);
}

function respostaDaImportacao(resposta: Response): boolean {
  return new URL(resposta.url()).pathname === rascunhos && resposta.request().method() === 'POST';
}

async function escolherArquivo(pagina: Page, texto: string): Promise<Response> {
  const resposta = pagina.waitForResponse(respostaDaImportacao);
  await pagina.locator('input[type=file]').setInputFiles(arquivoComTexto(texto));
  return resposta;
}

async function escolherArquivoPeloTeclado(pagina: Page, texto: string): Promise<Response> {
  const botao = pagina.getByRole('button', { name: 'Importar documento' });
  await botao.focus();
  await expect(botao).toBeFocused();
  const escolha = pagina.waitForEvent('filechooser');
  const resposta = pagina.waitForResponse(respostaDaImportacao);
  await pagina.keyboard.press('Enter');
  await (await escolha).setFiles(arquivoComTexto(texto));
  return resposta;
}

async function verificarArquivoCortado(pagina: Page, texto: string): Promise<void> {
  const pedidos: string[] = [];
  pagina.on('request', (pedido) => {
    if (new URL(pedido.url()).pathname === rascunhos && pedido.method() === 'POST')
      pedidos.push(pedido.url());
  });
  await pagina
    .locator('input[type=file]')
    .setInputFiles(arquivoComTexto(texto.slice(0, Math.floor(texto.length / 2))));
  await expect(pagina.getByRole('heading', { name: 'Arquivo recusado' })).toBeVisible();
  await expect(pagina.getByRole('alert')).toHaveText(
    'O arquivo não é um documento JSON válido. Nada foi enviado.',
  );
  expect(pedidos).toHaveLength(0);
}

async function verificarRecusa(pagina: Page, texto: string, nome: string): Promise<void> {
  const resposta = await escolherArquivo(pagina, documentoForaDoFormato(texto));
  expect(resposta.status()).toBe(422);
  await expect(pagina.getByText('O documento não foi importado.')).toBeVisible();
  for (const ponto of ['/propriedadeDesconhecida', '/identificacao/outraPropriedadeDesconhecida']) {
    await verificarPontoDaRecusa(pagina, ponto);
  }
  const encontrado = await acharNaListagem<{ nome: string }>(
    PESSOA,
    `${rascunhos}?limit=100`,
    (item) => item.nome === nome,
  );
  expect(encontrado).toBeUndefined();
}

async function verificarPontoDaRecusa(pagina: Page, ponto: string): Promise<void> {
  const causa = pagina.locator('li').filter({ hasText: `Ponto do documento: ${ponto}` });
  await expect(causa.getByText(`Ponto do documento: ${ponto}`, { exact: true })).toBeVisible();
  await expect(causa.locator('code')).toHaveText(CODIGO);
  await expect(causa.getByRole('link')).toHaveAttribute('href', new RegExp(`${CODIGO}$`));
}

async function verificarCriacao(pagina: Page, texto: string, nome: string): Promise<void> {
  const resposta = await escolherArquivoPeloTeclado(pagina, texto);
  expect(resposta.status()).toBe(201);
  expect(resposta.request().postData()).toBe(texto);
  const { id } = (await resposta.json()) as { id: string };
  expect(id).toMatch(/^[0-9a-f-]{36}$/i);
  const avisos = pagina.getByRole('region', { name: 'Notificações do sistema' });
  await expect(avisos.getByText('Processo importado.', { exact: true })).toBeVisible();
  await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/rascunhos/${id}$`));
  await expect(pagina.getByRole('heading', { name: 'Diagnóstico da importação' })).toBeVisible();
  await verificarRascunhoNaLista(pagina, nome, id);
}

function esperarListagem(pagina: Page) {
  return pagina.waitForResponse(
    (item) => new URL(item.url()).pathname === rascunhos && item.request().method() === 'GET',
  );
}

async function verificarRascunhoNaLista(pagina: Page, nome: string, id: string): Promise<void> {
  const resposta = esperarListagem(pagina);
  await pagina.goto('/processo-seletivo');
  const lista = pagina.getByRole('region', { name: 'Processos importados' });
  const link = lista.getByRole('link', { name: nome, exact: true });
  await procurarNasPaginas(lista, link, await resposta, rascunhos);
  await expect(lista.getByRole('link', { name: nome, exact: true })).toHaveAttribute(
    'href',
    `/processo-seletivo/rascunhos/${id}`,
  );
}

async function excluirRascunho(id: string): Promise<void> {
  const caminho = `${rascunhos}/${id}`;
  const leitura = await chamarApi(PESSOA, 'GET', caminho);
  // Publicado permanece no ambiente descartável; cada execução usa nome e identificador próprios.
  if (leitura.status === 404) return;
  expect(leitura.status).toBe(200);
  const etag = leitura.cabecalhos.get('etag');
  if (!etag) throw new Error('A leitura do rascunho não retornou ETag.');
  const exclusao = await chamarApi(PESSOA, 'DELETE', caminho, { cabecalhos: { 'If-Match': etag } });
  expect(exclusao.status).toBe(204);
}

async function excluirRascunhosCriados(respostas: Response[]): Promise<void> {
  for (const resposta of respostas) {
    const { id } = (await resposta.json()) as { id: string };
    await excluirRascunho(id);
  }
}

function acompanharCriacoes(pagina: Page, respostas: Response[]): void {
  pagina.on('response', (resposta) => {
    if (respostaDaImportacao(resposta) && resposta.status() === 201) respostas.push(resposta);
  });
}

type FluxoDeImportacao = (
  pagina: Page,
  documento: Awaited<ReturnType<typeof prepararDocumento>>,
  respostas: Response[],
) => Promise<void>;

async function limparImportacao(pagina: Page, respostas: Response[]) {
  try {
    await excluirRascunhosCriados(respostas);
  } finally {
    await pagina.context().close();
  }
}

async function comImportacao(browser: Browser, executar: FluxoDeImportacao): Promise<number> {
  const documento = await prepararDocumento();
  const pagina = await entrarComoPersona(browser, APLICACAO, PESSOA, '/processo-seletivo');
  const respostas: Response[] = [];
  acompanharCriacoes(pagina, respostas);
  try {
    await executar(pagina, documento, respostas);
    return respostas.length;
  } finally {
    await limparImportacao(pagina, respostas);
  }
}

async function executarImportacao(browser: Browser): Promise<number> {
  return comImportacao(browser, async (pagina, documento, respostas) => {
    await verificarArquivoCortado(pagina, documento.texto);
    await verificarRecusa(pagina, documento.texto, documento.nome);
    await verificarCriacao(pagina, documento.texto, documento.nome);
    const { id } = (await respostas[0].json()) as { id: string };
    await pagina.goto(`/processo-seletivo/rascunhos/${id}`);
    await publicarEConferir(pagina, documento, id);
  });
}

async function cancelarExclusao(pagina: Page, id: string) {
  const excluir = botaoExcluir(pagina);
  const dialogo = dialogoDeExclusao(pagina);
  await tabularAte(pagina, excluir);
  await pagina.keyboard.press('Enter');
  await expect(dialogo).toBeVisible();
  await tabularAte(pagina, dialogo.getByRole('button', { name: 'Cancelar' }));
  await pagina.keyboard.press('Enter');
  await expect(dialogo).toBeHidden();
  await expect(excluir).toBeFocused();
  expect((await chamarApi(PESSOA, 'GET', `${rascunhos}/${id}`)).status).toBe(200);
}

async function confirmarExclusao(pagina: Page, nome: string, id: string) {
  await pagina.keyboard.press('Enter');
  await expect(dialogoDeExclusao(pagina)).toBeVisible();
  await tabularAte(
    pagina,
    dialogoDeExclusao(pagina).getByRole('button', { name: 'Excluir', exact: true }),
  );
  const listagem = esperarListagem(pagina);
  await pagina.keyboard.press('Enter');
  await expect(pagina).toHaveURL(/\/processo-seletivo$/);
  const aviso = pagina.getByTestId('notification-host-title');
  await expect(aviso).toBeVisible();
  await expect(aviso).toHaveText('Processo importado excluído.');
  await conferirExclusaoNaLista(pagina, nome, id, await listagem);
}

async function conferirExclusaoNaLista(pagina: Page, nome: string, id: string, listagem: Response) {
  const lista = pagina.getByRole('region', { name: 'Processos importados' });
  const link = lista.getByRole('link', { name: nome, exact: true });
  await procurarNasPaginas(lista, link, listagem, rascunhos);
  await expect(link).toHaveCount(0);
  expect((await chamarApi(PESSOA, 'GET', `${rascunhos}/${id}`)).status).toBe(404);
}

async function importarCorrecao(pagina: Page, texto: string, id: string): Promise<Response> {
  const resposta = pagina.waitForResponse(
    (item) =>
      new URL(item.url()).pathname === `${rascunhos}/${id}` && item.request().method() === 'PUT',
  );
  await escolherDocumentoCorrigido(pagina, texto);
  return resposta;
}

async function conferirRascunhoNaoPublicado(pagina: Page, id: string): Promise<void> {
  await expect(pagina.locator('.badge').filter({ hasText: /^Rascunho$/ })).toBeVisible();
  await expect(pagina.getByRole('button', { name: 'Publicar', exact: true })).toBeVisible();
  expect((await chamarApi(PESSOA, 'GET', `${rascunhos}/${id}`)).status).toBe(200);
  expect((await chamarApi(PESSOA, 'GET', `/api/selecao/processos-seletivos/${id}`)).status).toBe(
    404,
  );
}

async function conferirCorrecao(
  pagina: Page,
  texto: string,
  nome: string,
  id: string,
): Promise<void> {
  expect((await importarCorrecao(pagina, texto, id)).status()).toBe(200);
  await expect(pagina.getByRole('heading', { name: nome, level: 1 })).toBeVisible();
  await expect(
    pagina.getByRole('heading', { name: 'Documento corrigido importado' }),
  ).toBeFocused();
  await conferirDocumento(pagina, texto);
  await conferirRascunhoNaoPublicado(pagina, id);
}

async function conferirRecusaDaCorrecao(
  pagina: Page,
  texto: string,
  nome: string,
  id: string,
): Promise<void> {
  expect((await importarCorrecao(pagina, documentoForaDoFormato(texto), id)).status()).toBe(422);
  await expect(
    pagina.getByRole('heading', { name: 'Resultado da importação do documento corrigido' }),
  ).toBeFocused();
  for (const ponto of ['/propriedadeDesconhecida', '/identificacao/outraPropriedadeDesconhecida']) {
    await verificarPontoDaRecusa(pagina, ponto);
  }
  await expect(pagina.getByRole('heading', { name: nome, level: 1 })).toBeVisible();
  await conferirRascunhoNaoPublicado(pagina, id);
}

test.describe('Importação do documento de processo seletivo', () => {
  test('recusa arquivos inválidos, importa e publica o rascunho', async ({ browser }) => {
    test.setTimeout(900_000);
    expect(await executarImportacao(browser)).toBe(1);
  });

  test('importa documento corrigido e recusa documento fora do formato', async ({ browser }) => {
    test.setTimeout(900_000);
    await comImportacao(browser, async (pagina, documento) => {
      const resposta = await escolherArquivoPeloTeclado(pagina, documento.texto);
      expect(resposta.status()).toBe(201);
      const { id } = (await resposta.json()) as { id: string };
      await abrirEConferirDocumentoImportado(pagina, documento.nome, documento.texto, id);
      const nome = `${documento.nome} corrigido`;
      const texto = documentoCorrigido(documento.texto, nome);
      await conferirCorrecao(pagina, texto, nome, id);
      await conferirRecusaDaCorrecao(pagina, texto, nome, id);
    });
  });

  test('cancela e confirma a exclusão do processo importado pelo teclado', async ({ browser }) => {
    test.setTimeout(900_000);
    await comImportacao(browser, async (pagina, documento) => {
      const resposta = await escolherArquivoPeloTeclado(pagina, documento.texto);
      expect(resposta.status()).toBe(201);
      const { id } = (await resposta.json()) as { id: string };
      await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/rascunhos/${id}$`));
      await verificarRascunhoNaLista(pagina, documento.nome, id);
      await pagina.getByRole('link', { name: documento.nome, exact: true }).click();
      await cancelarExclusao(pagina, id);
      await confirmarExclusao(pagina, documento.nome, id);
    });
  });
});

async function abrirEConferirDocumentoImportado(
  pagina: Page,
  nome: string,
  texto: string,
  id: string,
) {
  await verificarRascunhoNaLista(pagina, nome, id);
  await pagina.getByRole('link', { name: nome, exact: true }).click();
  await conferirDocumento(pagina, texto);
  await pagina.reload();
}
