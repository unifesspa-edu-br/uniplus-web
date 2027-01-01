import { expect, test } from '@playwright/test';
import { horizontalOverflow, prepararSeletorDeArquivo, runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  ARQUIVO_ID,
  EXIGENCIA_COMPLEMENTAR,
  PRAZO_ID,
  novaApiDoRecurso,
  simularRecurso,
} from '../support/recurso-api-simulada';
import {
  abrirFormulario,
  abrirInscricoes,
  conferirTextoProtegido,
  tabularAte,
} from '../support/recurso-na-tela';

test('apresenta recurso e abre o comprovante pelo teclado', async ({ page }) => {
  await simularRecurso(page);
  await abrirFormulario(page);
  await tabularAte(page, page.getByRole('textbox', { name: /Justificativa/ }));
  await page.keyboard.type('Peço a revisão da classificação apresentada.');
  await tabularAte(page, page.getByRole('button', { name: 'Enviar recurso', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('group', { name: 'Resultado do envio' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Ver comprovante', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Versões enviadas' })).toBeVisible();
});

test('altera e consulta as versões e o comprovante pelo teclado', async ({ page }) => {
  const api = await simularRecurso(page);
  api.apresentado = true;
  await abrirInscricoes(page);
  await tabularAte(page, page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }));
  await page.keyboard.press('Enter');
  await tabularAte(page, page.getByRole('link', { name: /^Alterar recurso ?: .+$/ }));
  await page.keyboard.press('Enter');
  const campo = page.getByRole('textbox', { name: /Justificativa/ });
  await tabularAte(page, campo);
  await page.keyboard.type('Peço a revisão da classificação atualizada.');
  await tabularAte(page, page.getByRole('button', { name: 'Enviar alteração', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Resultado do envio' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Ver comprovante', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Versões enviadas' })).toBeVisible();
  await tabularAte(page, page.getByRole('link', { name: 'Versão 1', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Versão 1', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('button', { name: 'Imprimir comprovante' })).toBeVisible();
});

test('envia, troca e exclui documento pelo teclado e mantém o foco', async ({ page }) => {
  const api = await simularRecurso(page);
  await abrirFormulario(page);
  const anexar = page.getByRole('button', { name: /Enviar Documento complementar/ });
  let escolha = prepararSeletorDeArquivo(page);
  await tabularAte(page, anexar);
  await page.keyboard.press('Enter');
  await (
    await escolha
  ).setFiles({ name: 'primeiro.pdf', mimeType: 'application/pdf', buffer: Buffer.from('arquivo') });
  let remover = page.getByRole('button', {
    name: 'Remover Arquivo 1 (primeiro.pdf) — Documento complementar',
  });
  escolha = prepararSeletorDeArquivo(page);
  await tabularAte(page, remover);
  await page.keyboard.press('Enter');
  await expect(anexar).toBeFocused();
  await page.keyboard.press('Enter');
  await (
    await escolha
  ).setFiles({ name: 'segundo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('arquivo') });
  remover = page.getByRole('button', {
    name: 'Remover Arquivo 1 (segundo.pdf) — Documento complementar',
  });
  await tabularAte(page, remover);
  await page.keyboard.press('Enter');
  await expect(anexar).toBeFocused();
  expect(api.etapasDoAnexo).toEqual([
    'iniciar',
    'enviar',
    'confirmar',
    'iniciar',
    'enviar',
    'confirmar',
  ]);
});

test('documentos e comprovante cabem em 320 pixels e atendem ao axe', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const api = await simularRecurso(page);
  api.apresentado = true;
  api.prazoEncerrado = true;
  await abrirInscricoes(page);
  await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
  await page.getByRole('link', { name: /^Ver comprovante ?: .+$/ }).click();
  await expect(page.getByRole('heading', { name: 'Documentos enviados' })).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual([]);
  expect(
    (await runAxeWcagAA(page, { include: 'ptl-comprovante-do-recurso-page' })).violations,
  ).toEqual([]);
});

test('formulário com documento cabe em 320 pixels e atende ao axe', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularRecurso(page);
  await abrirFormulario(page);
  await expect(page.getByRole('heading', { name: 'Documento complementar' })).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual([]);
  expect((await runAxeWcagAA(page, { include: 'ptl-formulario-do-recurso' })).violations).toEqual(
    [],
  );
});

test('não expõe o texto do recurso no console, endereço ou título', async ({ page }) => {
  const mensagens: string[] = [];
  page.on('console', (mensagem) => mensagens.push(mensagem.text()));
  await simularRecurso(page);
  await abrirFormulario(page);
  const texto = 'Peço a revisão da classificação apresentada no resultado.';
  await page.getByRole('textbox', { name: /Justificativa/ }).fill(texto);
  await conferirTextoProtegido(page, texto);
  expect(await page.title()).not.toContain(texto);
  await page.getByRole('button', { name: 'Enviar recurso', exact: true }).click();
  await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
  await conferirTextoProtegido(page, texto);
  expect(await page.title()).not.toContain(texto);
  expect(mensagens.join('\n')).not.toContain(texto);
});

test('avisa a segunda aba ao salvar versão anterior e conserva o texto', async ({
  page,
  context,
}) => {
  const segunda = await context.newPage();
  const primeiraApi = await simularRecurso(page);
  const segundaApi = await simularRecurso(segunda);
  primeiraApi.apresentado = true;
  segundaApi.apresentado = true;
  let versao = 1;
  const respostas: number[] = [];
  for (const aba of [page, segunda]) {
    await aba.route(new RegExp(`/inscricao/recursos/${PRAZO_ID}$`), async (rota) => {
      if (rota.request().method() !== 'PUT') return rota.fallback();
      expect(rota.request().headers()['if-match']).toBe('"v1"');
      if (rota.request().headers()['if-match'] === `"v${versao}"`) {
        versao++;
        respostas.push(200);
        return rota.fallback();
      }
      respostas.push(412);
      return rota.fulfill({
        status: 412,
        contentType: 'application/problem+json',
        headers: { 'access-control-allow-origin': '*' },
        json: {
          status: 412,
          title: 'O recurso foi atualizado',
          detail: 'O recurso foi atualizado.',
          code: 'uniplus.selecao.recurso.precondicao_falhou',
          traceId: 'a'.repeat(32),
        },
      });
    });
  }
  await abrirInscricoes(page);
  await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
  await page.getByRole('link', { name: /^Alterar recurso ?: .+$/ }).click();
  await abrirInscricoes(segunda);
  await segunda.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
  await segunda.getByRole('link', { name: /^Alterar recurso ?: .+$/ }).click();
  const texto = 'Peço a revisão da análise dos documentos.';
  await segunda.getByRole('textbox', { name: /Justificativa/ }).fill(texto);
  await page
    .getByRole('textbox', { name: /Justificativa/ })
    .fill('Peço a revisão da classificação.');
  const documento = page
    .locator('section')
    .filter({
      has: page.getByRole('heading', { name: 'Documento complementar', exact: true }),
    })
    .last();
  await documento.locator('input[type="file"]').setInputFiles({
    name: 'documento.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('arquivo'),
  });
  await expect(documento.getByText('Arquivo 1 (documento.pdf)', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Enviar alteração' }).click();
  await expect(page.getByText('Recurso recebido', { exact: true })).toBeVisible();
  expect(primeiraApi.etapasDoAnexo).toEqual(['iniciar', 'enviar', 'confirmar']);
  segundaApi.versao = versao;
  segundaApi.documentos = [
    {
      arquivoId: ARQUIVO_ID,
      exigenciaId: EXIGENCIA_COMPLEMENTAR,
      nome: 'Documento complementar',
      rotulo: 'Arquivo 1',
      tipoDeMidia: 'application/pdf',
      tamanhoBytes: 7,
      confirmadoEm: '2027-01-27T14:05:09Z',
      situacao: {
        codigo: 'EM_VERIFICACAO',
        rotulo: 'Em verificação',
      },
      mensagem: null,
      naVersaoAtual: true,
      retirado: false,
      podeAbrir: true,
      podeRetirar: true,
    },
  ];
  await segunda.getByRole('button', { name: 'Enviar alteração' }).click();
  await expect(segunda.getByText('O recurso foi atualizado', { exact: true })).toBeVisible();
  await segunda.getByRole('button', { name: 'Carregar a última versão' }).click();
  const documentoRelido = segunda
    .locator('section')
    .filter({
      has: segunda.getByRole('heading', { name: 'Documento complementar', exact: true }),
    })
    .last();
  await expect(documentoRelido.getByText('Arquivo 1', { exact: true })).toBeVisible();
  await expect(
    segunda.getByText('A lista de documentos foi alterada.', { exact: true }),
  ).toBeVisible();
  await expect(segunda.getByRole('textbox', { name: /Justificativa/ })).toHaveValue(texto);
  await expect(
    segunda.getByRole('button', { name: 'Enviar alteração', exact: true }),
  ).toBeEnabled();
  expect(respostas).toEqual([200, 412]);
});

test('remove o documento em outra aba, para a consulta, anuncia e deixa sair', async ({
  page,
  context,
}) => {
  await page.clock.install();
  const api = novaApiDoRecurso();
  await simularRecurso(page, api);
  let leituras = 0;
  page.on('request', (pedido) => {
    if (pedido.method() === 'GET' && new URL(pedido.url()).pathname.endsWith('/formulario')) {
      leituras++;
    }
  });
  await abrirFormulario(page);
  const documento = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Documento complementar', exact: true }) })
    .last();
  const escolha = prepararSeletorDeArquivo(page);
  await page.getByRole('button', { name: /Enviar Documento complementar/ }).click();
  await (
    await escolha
  ).setFiles({
    name: 'documento.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('arquivo'),
  });
  await expect(documento.getByText('Arquivo 1 (documento.pdf)', { exact: true })).toBeVisible();
  const segunda = await context.newPage();
  await simularRecurso(segunda, api);
  await abrirFormulario(segunda);
  const documentoSegunda = segunda
    .locator('section')
    .filter({ has: segunda.getByRole('heading', { name: 'Documento complementar', exact: true }) })
    .last();
  await documentoSegunda.getByRole('button', { name: /Remover Arquivo 1/ }).click();
  await expect(documento.getByText('Arquivo 1 (documento.pdf)', { exact: true })).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(
    page.getByText('Arquivo 1: removido em outra aba ou aparelho.', { exact: true }),
  ).toBeVisible();
  const leiturasAoSumir = leituras;
  await page.clock.fastForward(11_000);
  // Devolve o turno à página para que um pedido disparado pelo relógio seja contado.
  await page.evaluate(() => Promise.resolve());
  expect(leituras).toBe(leiturasAoSumir);
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Minhas inscrições' })
    .click();
  await expect(page).toHaveURL(/\/inscricao$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await segunda.close();
});

test('ao sumir o documento focado em outra aba, o foco vai ao botão de anexar', async ({
  page,
  context,
}) => {
  const api = novaApiDoRecurso();
  await simularRecurso(page, api);
  await abrirFormulario(page);
  const documento = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Documento complementar', exact: true }) })
    .last();
  const anexar = page.getByRole('button', { name: /Enviar Documento complementar/ });
  const escolha = prepararSeletorDeArquivo(page);
  await anexar.click();
  await (
    await escolha
  ).setFiles({
    name: 'documento.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('arquivo'),
  });
  const remover = documento.getByRole('button', { name: /Remover Arquivo 1/ });
  await remover.focus();
  await expect(remover).toBeFocused();
  const segunda = await context.newPage();
  await simularRecurso(segunda, api);
  await abrirFormulario(segunda);
  const documentoSegunda = segunda
    .locator('section')
    .filter({ has: segunda.getByRole('heading', { name: 'Documento complementar', exact: true }) })
    .last();
  await documentoSegunda.getByRole('button', { name: /Remover Arquivo 1/ }).click();
  await expect(documento.getByText('Arquivo 1 (documento.pdf)', { exact: true })).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(anexar).toBeFocused();
  expect(api.documentos).toEqual([]);
  expect((await runAxeWcagAA(page, { include: 'ptl-formulario-do-recurso' })).violations).toEqual(
    [],
  );
  await segunda.close();
});
