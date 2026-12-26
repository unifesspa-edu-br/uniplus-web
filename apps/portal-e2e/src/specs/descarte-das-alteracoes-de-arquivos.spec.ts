import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import {
  criarProcessoComDocumentosNaInscricao,
  PDF_MINIMO,
  runAxeWcagAA,
} from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { REGINA } from '../support/personas-do-comprovante-de-residencia';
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
} from '../support/passos-da-inscricao';

let processoId: string;
let urlDoComprovante: string;

const processo = {
  nome: 'E2E descarte de alterações de arquivos',
  identificador: 'e2e-descarte-de-arquivos',
  fimDaInscricaoEmMinutos: 12,
  documentos: [
    {
      codigoDoTipo: 'COMPROVANTE_RESIDENCIA',
      faseCodigo: 'INSCRICAO',
      formularioCodigo: 'INSCRICAO',
    },
  ],
};

test.beforeAll(async () => {
  test.setTimeout(600_000);
  processoId = await criarProcessoComDocumentosNaInscricao(processo);
});

test.use({ video: 'off', screenshot: 'off', trace: 'off' });
test.describe.configure({ mode: 'serial', retries: 0 });

const lista = (page: Page): Locator =>
  page.getByRole('list', { name: 'Arquivos: Comprovante de residência' });
const botao = (page: Page): Locator =>
  page.getByRole('button', { name: 'Descartar alterações de arquivos', exact: true });
const dialogo = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Descartar alterações de arquivos?' });

async function entrarNaInscricao(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, REGINA.usuario, REGINA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
}

async function selecionarArquivo(page: Page, nome: string): Promise<void> {
  const documento = page.locator('insc-envio-do-documento').filter({
    has: page.getByText('Enviar Comprovante de residência', { exact: true }),
  });
  await documento
    .locator('input[type="file"]')
    .setInputFiles({ name: nome, mimeType: 'application/pdf', buffer: PDF_MINIMO });
}

async function enviarArquivo(page: Page, nome: string, quantidade: number): Promise<void> {
  await selecionarArquivo(page, nome);
  await expect(lista(page).locator('.uni-uploader__item.is-success')).toHaveCount(quantidade, {
    timeout: 60_000,
  });
}

async function primeiroEnvio(page: Page): Promise<string> {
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
}

async function abrirDocumentos(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await irParaSecao(page, 'Documentos');
  await expect(lista(page).getByRole('listitem')).toHaveCount(2, { timeout: 60_000 });
}

async function alterarArquivos(page: Page): Promise<void> {
  await lista(page)
    .getByRole('button', { name: /^Remover Arquivo 1 / })
    .click();
  await expect(lista(page).getByRole('listitem').filter({ hasText: 'Arquivo 1' })).toContainText(
    'Retirado: continua valendo até você enviar a inscrição de novo.',
  );
  await anexarTerceiroArquivo(page);
  await expect(page.getByText('Alteração ainda não enviada', { exact: true })).toBeVisible();
  await expect(botao(page)).toBeVisible();
}

async function anexarTerceiroArquivo(page: Page): Promise<void> {
  await selecionarArquivo(page, 'terceiro.pdf');
  await expect(lista(page).getByRole('listitem')).toHaveCount(3);
  await expect(lista(page).getByRole('listitem').filter({ hasText: 'Arquivo 3' })).toContainText(
    'Novo: só vale depois que você enviar a inscrição de novo.',
    { timeout: 60_000 },
  );
}

async function conferirTeclado(page: Page): Promise<void> {
  await botao(page).focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(botao(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialogo(page)).toBeVisible();
  await conferirFocoNoDialogo(page);
  await page.keyboard.press('Escape');
  await expect(dialogo(page)).toBeHidden();
  await expect(botao(page)).toBeFocused();
}

async function conferirFocoNoDialogo(page: Page): Promise<void> {
  await expect(dialogo(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialogo(page).getByRole('button', { name: 'Voltar' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialogo(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
}

async function confirmarDescarte(page: Page): Promise<void> {
  await dialogo(page).getByRole('button', { name: 'Descartar alterações', exact: true }).click();
  await expect(botao(page)).toBeHidden({ timeout: 60_000 });
  await expect(page.getByText('Alteração ainda não enviada', { exact: true })).toBeHidden();
}

async function conferirArquivosOriginais(page: Page): Promise<void> {
  const arquivos = lista(page).getByRole('listitem');
  await expect(arquivos).toHaveCount(2, { timeout: 60_000 });
  await expect(arquivos.filter({ hasText: 'Arquivo 1' })).toBeVisible();
  await expect(arquivos.filter({ hasText: 'Arquivo 2' })).toBeVisible();
  await expect(lista(page)).not.toContainText('Retirado: continua valendo');
  await expect(lista(page)).not.toContainText('Novo: só vale depois');
  await expect(lista(page)).not.toContainText('Arquivo 3');
}

async function confirmarEConferir(page: Page): Promise<void> {
  await page.keyboard.press('Enter');
  await expect(dialogo(page)).toBeVisible();
  await confirmarDescarte(page);
  await expect(
    page
      .locator('ui-regiao-de-aviso[aria-live="polite"]')
      .filter({ hasText: 'Alterações de arquivos descartadas. Vale o seu último envio.' }),
  ).toHaveCount(1);
  await conferirArquivosOriginais(page);
}

async function conferirAcessibilidadeEComprovante(page: Page): Promise<void> {
  const acessibilidade = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(acessibilidade.violations).toEqual([]);
  await page.goto(urlDoComprovante);
}

async function reabrirEAlterar(page: Page): Promise<void> {
  await abrirDocumentos(page);
  await alterarArquivos(page);
}

test('descarta as alterações de arquivo com confirmação pelo teclado', async ({ page }) => {
  test.setTimeout(180_000);
  urlDoComprovante = await test.step('Preencher e enviar a inscrição com dois arquivos', () =>
    primeiroEnvio(page));
  await test.step('Reabrir a inscrição e alterar os arquivos', () => reabrirEAlterar(page));
  await test.step('Abrir e fechar a confirmação pelo teclado', () => conferirTeclado(page));
  await test.step('Confirmar o descarte e conferir os arquivos', () => confirmarEConferir(page));
  await test.step('Verificar acessibilidade e comprovante anterior', () =>
    conferirAcessibilidadeEComprovante(page));
  await expect(comprovante(page)).toContainText('Envio 1 de 1');
});

async function abrirConfirmacaoComAlteracao(page: Page): Promise<void> {
  await entrarNaInscricao(page);
  await irParaSecao(page, 'Documentos');
  await alterarArquivos(page);
  await botao(page).click();
  await expect(dialogo(page)).toBeVisible();
}

async function descartarNaOutraAba(context: BrowserContext): Promise<void> {
  const outra = await context.newPage();
  await outra.goto(`/inscricao/${processoId}`);
  await expect(botao(outra)).toBeVisible({ timeout: 60_000 });
  await botao(outra).click();
  await confirmarDescarte(outra);
  await outra.close();
}

async function confirmarEConferirOsArquivos(page: Page): Promise<void> {
  await confirmarDescarte(page);
  await conferirArquivosOriginais(page);
}

test('outra aba já descartou: a tela só se atualiza, sem erro', async ({ page, context }) => {
  test.setTimeout(180_000);
  await test.step('Criar alteração pendente e abrir a confirmação na primeira aba', () =>
    abrirConfirmacaoComAlteracao(page));
  await test.step('Descartar a alteração na segunda aba da mesma sessão', () =>
    descartarNaOutraAba(context));
  await test.step('Confirmar na primeira aba sem apresentar erro', () =>
    confirmarEConferirOsArquivos(page));
  await expect(page.getByRole('alert')).toHaveCount(0);
});
