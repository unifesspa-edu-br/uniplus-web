import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { test, expect, type Browser, type Page, type Response } from '@playwright/test';
import { publicarEConferir } from '../fixtures/publicacao-do-rascunho';
import { acharNaListagem, chamarApi, entrarComoPersona } from '@uniplus/shared-e2e';

const PESSOA = 'betina.neves';
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
const ENDERECO = '/api/selecao/rascunhos-de-processos-seletivos';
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

function arquivoComTexto(texto: string) {
  return { name: 'documento.json', mimeType: 'application/json', buffer: Buffer.from(texto) };
}

function respostaDaImportacao(resposta: Response): boolean {
  return new URL(resposta.url()).pathname === ENDERECO && resposta.request().method() === 'POST';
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
    if (new URL(pedido.url()).pathname === ENDERECO && pedido.method() === 'POST')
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
    `${ENDERECO}?limit=100`,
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
  await expect(avisos.getByText('Rascunho criado.', { exact: true })).toBeVisible();
  await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/rascunhos/${id}$`));
  await expect(pagina.getByRole('heading', { name: 'Diagnóstico da importação' })).toBeVisible();
  await verificarRascunhoNaLista(pagina, nome, id);
}

async function verificarRascunhoNaLista(pagina: Page, nome: string, id: string): Promise<void> {
  await pagina.goto('/processo-seletivo');
  const lista = pagina.getByRole('region', { name: 'Rascunhos importados' });
  await procurarNaLista(pagina, nome);
  await expect(lista.getByRole('link', { name: nome, exact: true })).toHaveAttribute(
    'href',
    `/processo-seletivo/rascunhos/${id}`,
  );
}

async function procurarNaLista(pagina: Page, nome: string): Promise<void> {
  const lista = pagina.getByRole('region', { name: 'Rascunhos importados' });
  await expect(lista).toHaveAttribute('aria-busy', 'false');
  const link = lista.getByRole('link', { name: nome, exact: true });
  const proximo = lista.getByRole('button', { name: 'Próximo', exact: true });
  while ((await link.count()) === 0 && (await proximo.isEnabled())) {
    const resposta = pagina.waitForResponse(
      (item) => new URL(item.url()).pathname === ENDERECO && item.request().method() === 'GET',
    );
    await proximo.click();
    expect((await resposta).status()).toBe(200);
    await expect(lista).toHaveAttribute('aria-busy', 'false');
  }
}

async function excluirRascunho(id: string): Promise<void> {
  const caminho = `${ENDERECO}/${id}`;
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

async function executarImportacao(browser: Browser): Promise<number> {
  const documento = await prepararDocumento();
  const pagina = await entrarComoPersona(browser, APLICACAO, PESSOA, '/processo-seletivo');
  const respostasCriadas: Response[] = [];
  acompanharCriacoes(pagina, respostasCriadas);
  try {
    await verificarArquivoCortado(pagina, documento.texto);
    await verificarRecusa(pagina, documento.texto, documento.nome);
    await verificarCriacao(pagina, documento.texto, documento.nome);
    const { id } = (await respostasCriadas[0].json()) as { id: string };
    await pagina.goto(`/processo-seletivo/rascunhos/${id}`);
    await publicarEConferir(pagina, documento, id);
    return respostasCriadas.length;
  } finally {
    try {
      await excluirRascunhosCriados(respostasCriadas);
    } finally {
      await pagina.context().close();
    }
  }
}

test.describe('Importação do documento de processo seletivo', () => {
  test('recusa arquivos inválidos, importa e publica o rascunho', async ({ browser }) => {
    test.setTimeout(900_000);
    expect(await executarImportacao(browser)).toBe(1);
  });
});
