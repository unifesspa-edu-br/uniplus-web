import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  criarProcessoComDocumentosNaInscricao,
  horizontalOverflow,
  PDF_MINIMO,
  runAxeWcagAA,
  type DocumentoExigidoAjustado,
} from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { REGINA } from '../support/personas-do-comprovante-de-residencia';
import {
  escolher,
  irParaSecao,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';

const DOCUMENTO = 'Comprovante de residência';
const SECAO_DO_FATOR = 'Fator de Atenuação das Desigualdades de Acesso';
const PERGUNTA_DO_FATOR = 'Deseja solicitar o Fator de Atenuação das Desigualdades de Acesso';
const CONTINUA_PEDIDO = `Continua pedido: ${DOCUMENTO} (obrigatório).`;
const ANEXAR_DE_NOVO =
  'O arquivo anexado antes não vale para este pedido. É preciso anexar de novo.';
const REGIOES_VIVAS = '[aria-live], [role="alert"], [role="status"]';

/** O mesmo tipo de documento, pedido por uma exigência a cada resposta da mesma pergunta. */
const pedidoQuandoRespondido = (resposta: 'true' | 'false'): DocumentoExigidoAjustado => ({
  codigoDoTipo: 'COMPROVANTE_RESIDENCIA',
  faseCodigo: 'INSCRICAO',
  formularioCodigo: 'INSCRICAO',
  condicoes: [
    { clausula: 0, dado: 'SOLICITA_FATOR_ATENUACAO', operador: 'IGUAL', valor: resposta },
  ],
});

let processoId: string;

test.beforeAll(async () => {
  test.setTimeout(600_000);
  processoId = await criarProcessoComDocumentosNaInscricao({
    nome: 'E2E mudança nos documentos',
    identificador: 'e2e-mudanca-nos-documentos',
    documentos: [pedidoQuandoRespondido('true'), pedidoQuandoRespondido('false')],
  });
});

test.use({ video: 'off', screenshot: 'off', trace: 'off' });
test.describe.configure({ mode: 'serial', retries: 0 });

const avisoDaMudanca = (page: Page): Locator => page.locator('insc-aviso-da-mudanca-na-lista');

/** O preenchimento termina pedindo o Fator, e o rascunho guarda essa resposta. */
async function prepararRascunho(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, REGINA.usuario, REGINA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
  await preencherDadosDoCandidato(page, REGINA, false);
  await preencherEtapasDaInscricao(page, true);
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: true }).first()).toBeAttached();
}

async function anexarComprovante(page: Page): Promise<void> {
  const documento = page.locator('insc-envio-do-documento').filter({
    has: page.getByText(`Enviar ${DOCUMENTO}`, { exact: true }),
  });
  await documento
    .locator('input[type="file"]')
    .setInputFiles({ name: 'comprovante.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO });
  await expect(documento.locator('.uni-uploader__item.is-success')).toHaveCount(1, {
    timeout: 60_000,
  });
}

/** Guarda cada texto que passa a entrar numa região viva, mesmo que seja trocado logo depois. */
async function registrarFrasesDitas(page: Page): Promise<() => Promise<readonly string[]>> {
  type PaginaComAsFrases = Window & { frasesDitas?: string[] };
  await page.evaluate(() => {
    const ditas: string[] = [];
    (window as PaginaComAsFrases).frasesDitas = ditas;
    new MutationObserver((mudancas) => {
      for (const { target, addedNodes } of mudancas) {
        if (!(target instanceof Element) || !target.closest('[aria-live]')) continue;
        ditas.push(...[...addedNodes].map((no) => no.textContent ?? ''));
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  return () => page.evaluate(() => (window as PaginaComAsFrases).frasesDitas ?? []);
}

async function conferirAvisoEmUmaSoRegiaoViva(page: Page): Promise<void> {
  const aviso = avisoDaMudanca(page);
  await expect(aviso).toContainText('A lista de documentos mudou');
  await expect(aviso.getByRole('listitem')).toContainText(`${CONTINUA_PEDIDO} ${ANEXAR_DE_NOVO}`);
  const regioes = page.locator(REGIOES_VIVAS).filter({ hasText: CONTINUA_PEDIDO });
  await expect(regioes).toHaveCount(1);
  await expect(regioes).toContainText(`${CONTINUA_PEDIDO} ${ANEXAR_DE_NOVO}`);
}

async function conferirEmTelaEstreita(page: Page): Promise<void> {
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(avisoDaMudanca(page)).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual([]);
  const acessibilidade = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(acessibilidade.violations).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 720 });
}

async function irAoDocumentoPeloTeclado(page: Page): Promise<void> {
  // O trecho só para leitor de tela entra no nome com um espaço antes dele.
  await avisoDaMudanca(page)
    .getByRole('button', { name: new RegExp(`^Ir ao documento ?: ${DOCUMENTO}$`) })
    .focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { level: 4, name: new RegExp(`^${DOCUMENTO}`) }),
  ).toBeFocused();
}

async function anexarSemOuvirAMudancaDeNovo(page: Page): Promise<void> {
  const frasesDitas = await registrarFrasesDitas(page);
  await anexarComprovante(page);
  await expect
    .poll(async () => (await frasesDitas()).join(' '))
    .toContain('Todos os documentos obrigatórios foram anexados.');
  expect((await frasesDitas()).filter((frase) => frase.includes(CONTINUA_PEDIDO))).toEqual([]);
}

async function conferirAvisoSemOPedidoDeAnexar(page: Page): Promise<void> {
  const aviso = avisoDaMudanca(page);
  await expect(aviso.getByRole('listitem')).toHaveText(CONTINUA_PEDIDO);
  await expect(aviso.getByRole('button', { name: /^Ir ao documento/ })).toHaveCount(0);
}

async function fecharAviso(page: Page): Promise<void> {
  await avisoDaMudanca(page).getByRole('button', { name: 'Fechar aviso' }).focus();
  await page.keyboard.press('Enter');
  await expect(avisoDaMudanca(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 3, name: /^Documentos/ })).toBeFocused();
}

test('avisa que a resposta mudou o documento pedido e que é preciso anexar de novo', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await test.step('Salvar o rascunho e anexar o documento pedido', async () => {
    await prepararRascunho(page);
    // Aberta de novo, a página não tem mudança a avisar.
    await page.reload();
    await irParaSecao(page, 'Documentos');
    await anexarComprovante(page);
    await expect(avisoDaMudanca(page)).toHaveCount(0);
  });

  await test.step('Mudar a resposta e conferir o aviso', async () => {
    await irParaSecao(page, SECAO_DO_FATOR);
    await escolher(page, PERGUNTA_DO_FATOR, 'Não');
    await conferirAvisoEmUmaSoRegiaoViva(page);
    await conferirEmTelaEstreita(page);
  });

  await test.step('Ir ao documento, anexar de novo e fechar o aviso', async () => {
    await irAoDocumentoPeloTeclado(page);
    await anexarSemOuvirAMudancaDeNovo(page);
    await conferirAvisoSemOPedidoDeAnexar(page);
    await fecharAviso(page);
  });
});
