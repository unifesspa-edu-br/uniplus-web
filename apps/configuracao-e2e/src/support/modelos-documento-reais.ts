import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  OPERADOR_DO_ROTEIRO,
  PDF_MINIMO,
  chamarApi,
  entrarComoPersona,
  garantirConcessao,
  garantirOperadorDoRoteiro,
  garantirPerfil,
} from '@uniplus/shared-e2e';

export const ROTA = '/modelos-documento';
export const ESPERA_DO_ARQUIVO_ENVIADO_MS = 120_000;
const ADMIN = '/api/configuracao/admin';
const APP = process.env['BASE_URL'] ?? 'http://localhost:4203';
const PERSONA = OPERADOR_DO_ROTEIRO;
const PROTECAO_DO_TIPO = {
  classificacaoProtecao: 'INTERNO',
  finalidadeTratamento: 'Conferir documentos no teste de modelos.',
  hipoteseLegal: 'CUMPRIMENTO_OBRIGACAO_LEGAL',
};

export interface CenarioDoModelo {
  readonly nome: string;
  readonly tipo: string;
  readonly tipoId: string;
}

export async function prepararPermissaoDoModelo(): Promise<void> {
  await garantirOperadorDoRoteiro();
  const perfil = await garantirPerfil(
    'Manutenção de modelos de documento (E2E)',
    'Permite manter modelos de documento na instituição.',
    ['configuracao:modelos-documento:manter'],
  );
  await garantirConcessao(PERSONA, perfil, '');
}

export async function criarTipoDoModelo(): Promise<CenarioDoModelo> {
  const sufixo = `${Date.now()}${randomUUID().slice(0, 8)}`;
  const nome = `Modelo E2E ${sufixo}`;
  const tipo = `Tipo E2E ${sufixo}`;
  const categoria = await primeiraCategoria();
  const criado = await chamarApi<string>(PERSONA, 'POST', `${ADMIN}/tipos-documento`, {
    corpo: corpoDoTipoDeDocumentoDeTeste(sufixo, tipo, categoria),
  });
  expect(criado.status, JSON.stringify(criado.corpo)).toBe(201);
  return { nome, tipo, tipoId: criado.corpo };
}

function corpoDoTipoDeDocumentoDeTeste(sufixo: string, tipo: string, categoria: string) {
  return {
    codigo: `E2E_${sufixo.toUpperCase()}`,
    nome: tipo,
    categoria,
    formatosAceitos: ['PDF', 'DOCX'],
    tamanhoMaximoBytes: 10 * 1024 * 1024,
    ...PROTECAO_DO_TIPO,
  };
}

async function primeiraCategoria(): Promise<string> {
  const categorias = await chamarApi<{ codigo: string }[]>(
    PERSONA,
    'GET',
    '/api/configuracao/categorias-documento',
  );
  expect(categorias.status).toBe(200);
  expect(categorias.corpo.length).toBeGreaterThan(0);
  return categorias.corpo[0].codigo;
}

export async function abrirModelos(browser: Browser, rota = ROTA): Promise<Page> {
  const pagina = await entrarComoPersona(browser, APP, PERSONA, rota);
  await pagina.route(/\?.*X-Amz-Signature=/i, async (rotaDeEnvio) => {
    if (rotaDeEnvio.request().method() !== 'PUT') return rotaDeEnvio.continue();
    const resposta = await rotaDeEnvio.fetch();
    await rotaDeEnvio.fulfill({
      response: resposta,
      headers: {
        ...resposta.headers(),
        'access-control-expose-headers': 'ETag',
      },
    });
  });
  return pagina;
}

export async function escolherArquivo(
  pagina: Page,
  rotulo: string,
  arquivo: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  await pagina
    .getByLabel(rotulo, { exact: true })
    .and(pagina.locator('ui-file-upload input[type="file"]'))
    .setInputFiles(arquivo);
}

export const PDF_DE_TESTE = { name: 'modelo.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO };

export async function cadastrarModelo(pagina: Page, cenario: CenarioDoModelo): Promise<void> {
  await pagina.getByRole('textbox', { name: 'Nome do modelo' }).fill(cenario.nome);
  await pagina
    .getByRole('textbox', { name: 'Descrição' })
    .fill('Modelo para conferência de documentos.');
  const tipo = pagina.getByRole('combobox', { name: 'Tipo de documento' });
  await tipo.fill(cenario.tipo);
  await pagina.getByRole('option', { name: new RegExp(cenario.tipo) }).click();
  await escolherArquivo(pagina, 'Adicionar arquivo', PDF_DE_TESTE);
  await pagina.getByRole('button', { name: 'Cadastrar modelo', exact: true }).click();
  await esperarArquivoConfirmado(pagina);
}

async function esperarArquivoConfirmado(pagina: Page): Promise<void> {
  await expect(
    pagina.getByRole('heading', { name: 'Modelo de documento', exact: true }),
  ).toBeVisible();
  await expect(pagina.getByRole('button', { name: 'Abrir arquivo PDF' })).toBeVisible({
    timeout: ESPERA_DO_ARQUIVO_ENVIADO_MS,
  });
}

export async function lerModelo(id: string) {
  return chamarApi<{
    nome: string;
    situacao: { codigo: string };
    arquivos: { id: string; formato: { codigo: string } }[];
  }>(PERSONA, 'GET', `${ADMIN}/modelos-documento/${id}`, {
    cabecalhos: { accept: 'application/vnd.uniplus.modelo-documento.v1+json' },
  });
}

export async function limparArquivosDoModelo(id: string): Promise<void> {
  const modelo = await lerModelo(id);
  expect(modelo.status).toBe(200);
  const caminho = `${ADMIN}/modelos-documento/${id}`;
  if (modelo.corpo.situacao.codigo === 'ATIVO') {
    const inativacao = await chamarApi(PERSONA, 'POST', `${caminho}/inativacao`);
    expect(inativacao.status).toBeLessThan(300);
  }
  for (const arquivo of modelo.corpo.arquivos) {
    const retirada = await chamarApi(PERSONA, 'DELETE', `${caminho}/arquivos/${arquivo.id}`);
    expect(retirada.status).toBeLessThan(300);
  }
}

export async function removerTipo(id: string): Promise<void> {
  const resposta = await chamarApi(PERSONA, 'DELETE', `${ADMIN}/tipos-documento/${id}`);
  expect(resposta.status, 'Remoção do tipo de documento').toBeLessThan(300);
}

export function prepararCenarioDoModelo() {
  let cenario: CenarioDoModelo;
  let id: string | undefined;
  test.beforeAll(async () => {
    test.setTimeout(600_000);
    await prepararPermissaoDoModelo();
    cenario = await criarTipoDoModelo();
  });
  test.afterAll(async () => encerrarCenario(cenario, id));
  return {
    cenario: () => cenario,
    identificar: (pagina: Page) => (id = new URL(pagina.url()).pathname.split('/').pop()),
  };
}

async function encerrarCenario(cenario: CenarioDoModelo, id: string | undefined): Promise<void> {
  if (id) await limparArquivosDoModelo(id);
  if (cenario && !id) await removerTipo(cenario.tipoId);
}

export async function confirmarDialogo(pagina: Page, dialogo: string, acao: string): Promise<void> {
  await pagina
    .getByRole('dialog', { name: dialogo })
    .getByRole('button', { name: acao, exact: true })
    .click();
}

export async function enviarArquivo(pagina: Page): Promise<void> {
  await pagina.getByRole('button', { name: 'Enviar arquivo', exact: true }).click();
}
