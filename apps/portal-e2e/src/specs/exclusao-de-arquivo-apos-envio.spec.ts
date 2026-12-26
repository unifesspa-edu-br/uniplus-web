import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import type { ProblemDetails } from '@uniplus/shared-data/selecao';
import {
  aguardarFimDaInscricao,
  criarProcessoComDocumentosNaInscricao,
  PDF_MINIMO,
} from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { REGINA } from '../support/personas-do-comprovante-de-residencia';
import { API_URL } from '../support/persona-da-inscricao';
import {
  irParaSecao,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
  revisarEAceitarTermos,
} from '../support/preenchimento-da-inscricao';
import {
  comprovante,
  enviarPeloTeclado,
  esperarComprovanteDoEnvio,
  obterAutorizacao,
} from '../support/passos-da-inscricao';

const TEXTO_DO_ARQUIVO_RETIRADO = 'Retirado: continua valendo até você enviar a inscrição de novo.';

let processoId: string;
let arquivoRestante: string;

test.beforeAll(async () => {
  test.setTimeout(600_000);
  processoId = await criarProcessoComDocumentosNaInscricao({
    nome: 'E2E exclusão após envio',
    identificador: 'e2e-exclusao-apos-envio',
    fimDaInscricaoEmMinutos: 12,
    documentos: [
      {
        codigoDoTipo: 'COMPROVANTE_RESIDENCIA',
        faseCodigo: 'INSCRICAO',
        formularioCodigo: 'INSCRICAO',
      },
    ],
  });
});

test.use({ video: 'off', screenshot: 'off', trace: 'off' });
test.describe.configure({ mode: 'serial', retries: 0 });

function valorObrigatorio(valor: string | null): string {
  if (!valor) throw new Error('A identificação do arquivo não foi informada.');
  return valor;
}

async function entrarNaInscricao(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, REGINA.usuario, REGINA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
}

async function enviarArquivo(page: Page, nome: string, quantidade: number): Promise<void> {
  const documento = page.locator('insc-envio-do-documento').filter({
    has: page.getByText('Enviar Comprovante de residência', { exact: true }),
  });
  await documento
    .locator('input[type="file"]')
    .setInputFiles({ name: nome, mimeType: 'application/pdf', buffer: PDF_MINIMO });
  await expect(documento.locator('.uni-uploader__item.is-success')).toHaveCount(quantidade, {
    timeout: 60_000,
  });
}

test('retira um arquivo após o envio e emite o comprovante do reenvio', async ({ page }) => {
  test.setTimeout(180_000);
  const primeiroComprovante =
    await test.step('Preencher e enviar a inscrição com dois arquivos', async () => {
      await entrarNaInscricao(page);
      await preencherDadosDoCandidato(page, REGINA, false);
      await preencherEtapasDaInscricao(page, true);
      await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
      await expect(page.getByText('Rascunho salvo.', { exact: true }).first()).toBeAttached();
      await irParaSecao(page, 'Documentos');
      await enviarArquivo(page, 'primeiro.pdf', 1);
      await enviarArquivo(page, 'segundo.pdf', 2);
      await revisarEAceitarTermos(page);
      await enviarPeloTeclado(page);
      await esperarComprovanteDoEnvio(page);
      await expect(comprovante(page)).toContainText('Envio 1 de 1');
      return page.url();
    });

  await test.step('Retirar um arquivo e conferir a persistência', async () => {
    await page.goto(`/inscricao/${processoId}`);
    await irParaSecao(page, 'Documentos');
    const lista = page.getByRole('list', { name: 'Arquivos: Comprovante de residência' });
    await expect(lista.getByRole('listitem')).toHaveCount(2, { timeout: 60_000 });
    await expect(lista.getByRole('listitem').first()).toHaveAttribute('data-arquivo', /.+/);
    const arquivoRetirado = valorObrigatorio(
      await lista.getByRole('listitem').first().getAttribute('data-arquivo'),
    );
    await lista
      .getByRole('button', { name: /^Remover / })
      .first()
      .click();
    const retirado = lista.locator(`[data-arquivo="${arquivoRetirado}"]`);
    const restante = lista.getByRole('listitem').filter({
      has: page.getByRole('button', { name: /^Remover / }),
    });
    await expect(lista.getByRole('listitem')).toHaveCount(2);
    await expect(retirado).toContainText(TEXTO_DO_ARQUIVO_RETIRADO);
    await expect(retirado.getByRole('button', { name: /^Remover / })).toHaveCount(0);
    await expect(restante).toHaveCount(1);
    arquivoRestante = valorObrigatorio(await restante.getAttribute('data-arquivo'));
    await page.reload();
    await irParaSecao(page, 'Documentos');
    await expect(lista.getByRole('listitem')).toHaveCount(2);
    await expect(retirado).toContainText(TEXTO_DO_ARQUIVO_RETIRADO);
    await expect(retirado.getByRole('button', { name: /^Remover / })).toHaveCount(0);
    await expect(restante).toHaveCount(1);
  });
  await test.step('Conferir o comprovante anterior e reenviar a inscrição', async () => {
    await page.goto(primeiroComprovante);
    await expect(comprovante(page)).toContainText('Envio 1 de 1');
    await page.goto(`/inscricao/${processoId}`);
    await enviarPeloTeclado(page, 'reenvio');
    await esperarComprovanteDoEnvio(page);
    expect(page.url()).not.toBe(primeiroComprovante);
    await expect(comprovante(page)).toContainText('Envio 2 de 2');
  });
});

test('após o prazo, não oferece exclusão e a API recusa o pedido', async ({ page, request }) => {
  test.setTimeout(900_000);
  await test.step('Aguardar o fim do prazo de inscrição', async () => {
    await aguardarFimDaInscricao(processoId);
  });

  const autorizacao = await test.step('Conferir que a exclusão não é oferecida', async () => {
    await entrarNaInscricao(page);
    const resposta = page.waitForResponse(
      (resposta) =>
        resposta.url().includes(`/processos-seletivos/${processoId}/inscricao`) &&
        resposta.request().method() === 'GET',
    );
    await page.reload();
    const autorizacaoDaSessao = await obterAutorizacao(await resposta);
    await expect(
      page.getByText('Não é possível corrigir esta inscrição agora.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Seções do formulário' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Remover / })).toHaveCount(0);
    return autorizacaoDaSessao;
  });
  await test.step('Conferir a recusa da API', async () => {
    const exclusao = await request
      .delete(
        `${API_URL}/api/selecao/processos-seletivos/${processoId}/inscricao/documentos/arquivos/${arquivoRestante}`,
        {
          headers: { Authorization: autorizacao, 'Idempotency-Key': randomUUID() },
        },
      )
      .catch(() => {
        throw new Error('Não foi possível solicitar a exclusão do arquivo.');
      });
    expect(exclusao.status()).toBe(422);
    const recusa = (await exclusao.json()) as ProblemDetails;
    expect(recusa.code).toBe('uniplus.selecao.formulario_processo.envio_fora_do_prazo');
  });
});
