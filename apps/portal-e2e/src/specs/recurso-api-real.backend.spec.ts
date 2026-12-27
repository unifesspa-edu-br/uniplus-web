/*
 * Preparação: processo publicado, classificação preliminar divulgada e prazo de recurso
 * aberto; quatro pessoas inscritas com direito de recorrer e sem recurso apresentado;
 * ato de ciência do recurso e documento opcional configurados. Para o prazo encerrado,
 * prepare outro processo com prazo curto já vencido; o prazo só vence em dia útil.
 *
 * E2E_RECURSO_JSON e E2E_RECURSO_ENCERRADO_JSON indicam arquivos JSON com os campos
 * processoId, prazoId, encerraEm, nomeDoProcesso e usernames (quatro nomes distintos).
 * E2E_EDITAL_EM_PDF indica um PDF de teste qualquer.
 */
import { expect, test, type Browser, type Page, type Response } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ReciboDoRecursoDto } from '@uniplus/shared-data/selecao';
import { abrirLista, lerCarga } from '../support/recurso-api-real';

const PRAZO_DA_VERIFICACAO_DO_ARQUIVO_MS = 120_000;

test.setTimeout(180_000);

function cargaAberta() {
  return lerCarga(process.env['E2E_RECURSO_JSON']);
}
async function abrirFormulario(page: Page, indice: number) {
  await abrirLista(page, cargaAberta(), indice);
  await page.getByRole('link', { name: /^Apresentar recurso ?: .+$/ }).click();
  await page.getByRole('checkbox', { name: /Classificação \(/ }).check();
}
function anexo(page: Page) {
  return page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Anexos', exact: true }) });
}
async function enviar(page: Page) {
  await page.getByRole('button', { name: /^Revisão e envio do recurso/ }).click();
  const termo = page.locator('article').filter({
    has: page.getByRole('heading', { name: 'Ciência recurso administrativo', exact: true }),
  });
  await termo.getByText('Li e aceito (obrigatório)').click();
  await expect(termo.getByRole('checkbox', { name: 'Li e aceito (obrigatório)' })).toBeChecked();
  await page.getByRole('button', { name: 'Enviar recurso', exact: true }).click();
  await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Ver comprovante', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Imprimir comprovante' })).toBeVisible();
}

async function anexarPdf(page: Page) {
  const pdf = process.env['E2E_EDITAL_EM_PDF'];
  if (!pdf) throw new Error('Informe E2E_EDITAL_EM_PDF com um PDF de teste válido.');
  await anexo(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'documento.pdf',
      mimeType: 'application/pdf',
      buffer: readFileSync(pdf),
    });
  await expect(
    anexo(page)
      .getByText(/^Arquivo \d+ \(documento\.pdf\)$/)
      .first(),
  ).toBeVisible();
}

test('apresenta recurso sem anexo e consulta o comprovante', async ({ page }) => {
  await abrirFormulario(page, 0);
  const texto = 'Peço a revisão da classificação apresentada no resultado.';
  await page.getByRole('textbox', { name: /Justificativa/ }).fill(texto);
  await enviar(page);
  await expect(page.getByText(texto, { exact: true })).toBeVisible();
});

test('anexo sai de em verificação para aceito sem recarregar e segue no comprovante', async ({
  page,
}) => {
  await abrirFormulario(page, 1);
  await page
    .getByRole('textbox', { name: /Justificativa/ })
    .fill('Peço a revisão da classificação com o documento de apoio.');
  await anexarPdf(page);
  const item = anexo(page).getByRole('listitem').filter({ hasText: '(documento.pdf)' });
  await expect(item.getByRole('status')).toContainText(/verifica/i);
  await page.evaluate(() => document.body.setAttribute('data-sem-recarga', 'sim'));
  await expect(item.getByRole('status')).toContainText('Envio concluído', {
    timeout: PRAZO_DA_VERIFICACAO_DO_ARQUIVO_MS,
  });
  await expect(page.locator('body')).toHaveAttribute('data-sem-recarga', 'sim');
  await enviar(page);
  await expect(page.getByText('Documentos enviados', { exact: true })).toBeVisible();
  await expect(page.getByText(/Arquivo 1/).first()).toBeVisible();
});

test('mostra recusa do arquivo e preserva a justificativa', async ({ page }) => {
  await abrirFormulario(page, 2);
  const texto = 'Peço a revisão da classificação apresentada no resultado.';
  const campo = page.getByRole('textbox', { name: /Justificativa/ });
  await campo.fill(texto);
  await anexo(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'invalido.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('Isto não é um PDF.'),
    });
  await expect(
    anexo(page).getByText(/O conteúdo deste arquivo não corresponde ao formato PDF/i),
  ).toBeVisible({ timeout: PRAZO_DA_VERIFICACAO_DO_ARQUIVO_MS });
  await expect(campo).toHaveValue(texto);
});

async function conferirRepeticao(page: Page, resposta: Response) {
  expect(resposta.ok()).toBe(true);
  const pedido = resposta.request();
  const headers = await pedido.allHeaders();
  const corpo = pedido.postDataBuffer();
  expect(Boolean(headers['authorization'] && headers['idempotency-key'] && corpo)).toBe(true);
  if (!corpo) throw new Error('O envio do recurso não contém corpo.');
  const autorizacao = { authorization: headers['authorization'] };
  const lista = `${pedido.url()}/versoes`;
  const consulta = {
    headers: { ...autorizacao, accept: 'application/vnd.uniplus.versoes-do-recurso.v1+json' },
  };
  const antes = await page.request.get(lista, consulta);
  expect(antes.ok()).toBe(true);
  const versoes = (await antes.json()) as Array<{ versao: number }>;
  const recibo = (await resposta.json()) as ReciboDoRecursoDto;
  expect(versoes).toHaveLength(1);
  expect(versoes.some((item) => item.versao === recibo.versao)).toBe(true);
  const repeticao = await page.request.post(pedido.url(), {
    headers: {
      ...autorizacao,
      accept: headers['accept'],
      'content-type': headers['content-type'],
      'idempotency-key': headers['idempotency-key'],
    },
    data: corpo,
  });
  expect(repeticao.ok()).toBe(true);
  expect(repeticao.headers()['idempotency-replayed']).toBe('true');
  const depois = await page.request.get(lista, consulta);
  expect(depois.ok()).toBe(true);
  expect(JSON.stringify(await depois.json()) === JSON.stringify(versoes)).toBe(true);
}

function aguardarEnvio(page: Page) {
  const carga = cargaAberta();
  const url = `/processos-seletivos/${carga.processoId}/inscricao/recursos/${carga.prazoId}`;
  return page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith(url));
}

test('repetir o envio com a mesma chave não cria outra versão', async ({ page }) => {
  await abrirFormulario(page, 2);
  await page
    .getByRole('textbox', { name: /Justificativa/ })
    .fill('Peço a conferência da minha classificação.');
  const recebimento = aguardarEnvio(page);
  await enviar(page);
  await conferirRepeticao(page, await recebimento);
});

const JUSTIFICATIVA_COM_DOCUMENTO = 'Peço a revisão da classificação com este documento de apoio.';

async function obterDadosProtegidos(page: Page, resposta: Response) {
  expect(resposta.ok()).toBe(true);
  const recibo = (await resposta.json()) as ReciboDoRecursoDto;
  expect(Boolean(recibo.numeroInscricao)).toBe(true);
  const urlApi = resposta.url();
  const urlComprovante = `${urlApi}/versoes/${recibo.versao}`;
  const headersDaPrimeira = await resposta.request().allHeaders();
  const comprovante = await page.request.get(urlComprovante, {
    headers: {
      authorization: headersDaPrimeira['authorization'],
      accept: 'application/vnd.uniplus.comprovante-do-recurso.v1+json',
    },
  });
  expect(comprovante.ok()).toBe(true);
  const dados = (await comprovante.json()) as {
    codigoDeVerificacao: string;
    documentos: Array<{ arquivoId: string; hashSha256: string | null }>;
  };
  expect(dados.documentos.length).toBe(1);
  const arquivoId = dados.documentos[0].arquivoId;
  expect(Boolean(arquivoId)).toBe(true);
  return { recibo, urlApi, urlComprovante, dados, arquivoId };
}

type DadosProtegidos = Awaited<ReturnType<typeof obterDadosProtegidos>>;

function valoresProtegidos(dados: DadosProtegidos): string[] {
  return [
    dados.recibo.numeroInscricao,
    JUSTIFICATIVA_COM_DOCUMENTO,
    dados.arquivoId,
    dados.dados.codigoDeVerificacao,
    dados.dados.documentos[0].hashSha256,
  ].filter((valor): valor is string => Boolean(valor));
}

async function conferirLeiturasDeOutraPessoa(
  outra: Page,
  dados: DadosProtegidos,
  autorizacao: string,
) {
  for (const [url, tipo] of [
    [dados.urlApi, 'recurso'],
    [dados.urlComprovante, 'comprovante-do-recurso'],
  ]) {
    const leitura = await outra.request.get(url, {
      headers: { authorization: autorizacao, accept: `application/vnd.uniplus.${tipo}.v1+json` },
    });
    expect([200, 403, 404]).toContain(leitura.status());
    const conteudo = await leitura.text();
    expect(valoresProtegidos(dados).every((valor) => !conteudo.includes(valor))).toBe(true);
  }
  const acesso = await outra.request.get(
    `${dados.urlApi}/documentos/arquivos/${dados.arquivoId}/acesso`,
    {
      headers: {
        authorization: autorizacao,
        accept: 'application/vnd.uniplus.acesso-arquivo-do-candidato.v1+json',
      },
    },
  );
  expect([403, 404]).toContain(acesso.status());
  const corpoDoAcesso = await acesso.text();
  const doArquivo = [dados.dados.documentos[0].hashSha256, '"url"'].filter(
    (valor): valor is string => Boolean(valor),
  );
  expect(doArquivo.every((valor) => !corpoDoAcesso.includes(valor))).toBe(true);
}

async function conferirTelasDeOutraPessoa(outra: Page, page: Page, dados: DadosProtegidos) {
  const carga = cargaAberta();
  for (const [caminho, api, titulo, carregando] of [
    [
      `/inscricao/${carga.processoId}/recursos/${carga.prazoId}`,
      `/processos-seletivos/${carga.processoId}/inscricao/recursos`,
      /^(Apresentar recurso|Alterar recurso|Recurso)$/,
      'Carregando o recurso...',
    ],
    [
      new URL(page.url()).pathname,
      new URL(dados.urlComprovante).pathname,
      /^Comprovante do recurso$/,
      'Carregando o comprovante...',
    ],
  ] as const) {
    const resposta = outra.waitForResponse(
      (r) => r.request().method() === 'GET' && new URL(r.url()).pathname.endsWith(api),
    );
    await outra.goto(caminho);
    await resposta;
    await expect(outra.getByRole('heading', { name: titulo, exact: true })).toBeVisible();
    await expect(outra.getByText(carregando, { exact: true })).toBeHidden();
    const conteudo = await outra.locator('body').innerText();
    expect(valoresProtegidos(dados).every((valor) => !conteudo.includes(valor))).toBe(true);
  }
}

async function conferirAcessoDeOutraPessoa(browser: Browser, page: Page, dados: DadosProtegidos) {
  const outra = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    const carga = cargaAberta();
    const lista = outra.waitForResponse(
      (r) =>
        r.request().method() === 'GET' &&
        r.url().endsWith(`/processos-seletivos/${carga.processoId}/inscricao/recursos`),
    );
    await abrirLista(outra, carga, 0);
    const headersDaOutra = await (await lista).request().allHeaders();
    expect(Boolean(headersDaOutra['authorization'])).toBe(true);
    await conferirLeiturasDeOutraPessoa(outra, dados, headersDaOutra['authorization']);
    await conferirTelasDeOutraPessoa(outra, page, dados);
  } finally {
    await outra.context().close();
  }
}

test('outra pessoa inscrita não acessa recurso, comprovante ou arquivo alheio', async ({
  page,
  browser,
}) => {
  await abrirFormulario(page, 3);
  await page.getByRole('textbox', { name: /Justificativa/ }).fill(JUSTIFICATIVA_COM_DOCUMENTO);
  await anexarPdf(page);
  const envio = aguardarEnvio(page);
  await enviar(page);
  const dados = await obterDadosProtegidos(page, await envio);
  await conferirAcessoDeOutraPessoa(browser, page, dados);
});
