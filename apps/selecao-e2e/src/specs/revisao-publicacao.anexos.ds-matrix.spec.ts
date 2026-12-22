import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { PROCESSO_ID, FASE_DE_COLETA, atoDoProcesso } from '../fixtures/processo-da-revisao';
import { mockarProcesso, mockarAtoPublicado, prepararARevisao } from '../support/api-da-revisao';
import { EnvioDeAnexosMockado } from '../support/envio-de-anexos';
import { semViolacaoNemTransbordo } from '../support/medicoes-do-passo';
import { irAoPasso } from '../support/navega-passo';

const TIPO_PDF = 'application/pdf';
const TIPO_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

async function escolherOsAnexos(page: Page): Promise<void> {
  await expect(page.locator('#anexos-edital-arquivo')).toBeEnabled();
  await page.locator('#anexos-edital-arquivo').setInputFiles([
    { name: 'cronograma.pdf', mimeType: TIPO_PDF, buffer: Buffer.from('%PDF-1.4 cronograma') },
    { name: 'modelo-de-recurso.docx', mimeType: TIPO_DOCX, buffer: Buffer.from('modelo') },
  ]);
}

async function enviarCronograma(pagina: Page): Promise<void> {
  await expect(pagina.locator('#anexos-edital-arquivo')).toBeEnabled();
  await pagina.locator('#anexos-edital-arquivo').setInputFiles({
    name: 'cronograma.pdf',
    mimeType: TIPO_PDF,
    buffer: Buffer.from('%PDF-1.4'),
  });
}

async function guardarNomeEReabrir(
  page: Page,
  envios: EnvioDeAnexosMockado,
  testInfo: TestInfo,
): Promise<void> {
  await enviarCronograma(page);
  const nome = page.getByLabel('Nome do anexo cronograma.pdf', { exact: true });
  await expect(nome).toHaveValue('cronograma.pdf');
  await nome.fill('Cronograma novo');
  await nome.blur();
  await expect.poll(() => envios.lista[0]?.nome).toBe('Cronograma novo');
  await page.reload();
  await irAoPasso(page, 'Revisão e publicação', testInfo);
  await expect(nome).toHaveValue('Cronograma novo');
}

async function retirarCronograma(page: Page, envios: EnvioDeAnexosMockado): Promise<void> {
  const id = envios.lista[0].documentoId;
  await page.getByRole('button', { name: /Remover cronograma\.pdf/ }).click();
  await expect(page.getByLabel('Nome do anexo cronograma.pdf', { exact: true })).toHaveCount(0);
  expect(envios.retirados).toEqual([id]);
  await semViolacaoNemTransbordo(page);
}

test.describe('Revisão e publicação — anexos do ato, matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await prepararARevisao(page, testInfo.project.name);
  });

  test('anexos enviados no rascunho: nome editável, recusa dita no campo, sem violar WCAG 2.1 AA nem transbordar', async ({
    page,
  }, testInfo) => {
    const envios = new EnvioDeAnexosMockado();
    await mockarProcesso(page, { cronogramaFases: [FASE_DE_COLETA] });
    await envios.instalar(page);
    await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await irAoPasso(page, 'Revisão e publicação', testInfo);

    await escolherOsAnexos(page);

    const nome = page.getByLabel('Nome do anexo cronograma.pdf', { exact: true });
    const outroNome = page.getByLabel('Nome do anexo modelo-de-recurso.docx', { exact: true });
    await expect(nome).toHaveValue('cronograma.pdf');
    await expect(outroNome).toHaveValue('modelo-de-recurso.docx');
    expect(envios.iniciados).toEqual(['cronograma.pdf', 'modelo-de-recurso.docx']);
    expect(envios.recebidos).toEqual([
      { nomeArquivo: 'cronograma.pdf', contentType: TIPO_PDF },
      { nomeArquivo: 'modelo-de-recurso.docx', contentType: TIPO_DOCX },
    ]);
    expect(envios.confirmados).toEqual(['cronograma.pdf', 'modelo-de-recurso.docx']);

    await nome.fill('Cronograma detalhado');
    await expect(nome).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Baixado como “Cronograma detalhado.pdf”.')).toBeVisible();
    await expect(outroNome).toHaveValue('modelo-de-recurso.docx');

    // O nome que o download não aceitaria é dito no campo, ligado a ele para o leitor de tela.
    await nome.fill('pasta/cronograma');
    await expect(nome).toHaveAttribute('aria-invalid', 'true');
    await expect(nome).toHaveAttribute('aria-describedby', /anexo-nome-erro-/);
    await expect(page.getByText(/O nome do anexo não pode ter/)).toBeVisible();
    await expect(outroNome).not.toHaveAttribute('aria-invalid', 'true');
    await semViolacaoNemTransbordo(page);

    await nome.fill('Cronograma detalhado');
    await expect(nome).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText(/O nome do anexo não pode ter/)).toHaveCount(0);
    await semViolacaoNemTransbordo(page);
  });

  test('mostra a recusa recebida após a verificação', async ({ page }, testInfo) => {
    const envios = new EnvioDeAnexosMockado();
    envios.recusarVerificacao = true;
    await mockarProcesso(page, { cronogramaFases: [FASE_DE_COLETA] });
    await envios.instalar(page);
    await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
    await irAoPasso(page, 'Revisão e publicação', testInfo);
    await enviarCronograma(page);
    await expect(
      page.getByText('Recusado. Este arquivo não passou na verificação de segurança.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Tentar novamente/ })).toHaveCount(0);
  });

  test('reabre a lista guardada e permite retirar um anexo', async ({ page }, testInfo) => {
    const envios = new EnvioDeAnexosMockado();
    await mockarProcesso(page, { cronogramaFases: [FASE_DE_COLETA] });
    await envios.instalar(page);
    await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
    await irAoPasso(page, 'Revisão e publicação', testInfo);
    await guardarNomeEReabrir(page, envios, testInfo);
    await semViolacaoNemTransbordo(page);
    await retirarCronograma(page, envios);
    await expect(page.getByText('Nenhum anexo no edital.')).toBeVisible();
  });

  test('permite tentar de novo após falha na leitura da lista', async ({ page }, testInfo) => {
    const envios = new EnvioDeAnexosMockado();
    envios.falharLeitura = true;
    await mockarProcesso(page, { cronogramaFases: [FASE_DE_COLETA] });
    await envios.instalar(page);
    await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
    await irAoPasso(page, 'Revisão e publicação', testInfo);
    const falha = page.locator('sel-anexos-do-edital ui-falha-de-leitura');
    await expect(falha).toContainText('O servidor não está respondendo no momento.');
    await semViolacaoNemTransbordo(page);
    envios.falharLeitura = false;
    await falha.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByText('Nenhum anexo no edital.')).toBeVisible();
    await semViolacaoNemTransbordo(page);
  });

  test('em consulta, mostra como texto os anexos que a versão vigente publicou', async ({
    page,
  }, testInfo) => {
    await mockarAtoPublicado(page);
    await mockarProcesso(page, { status: 'publicado', cronogramaFases: [FASE_DE_COLETA] });
    const ato = atoDoProcesso();
    await page.route(/\/atos(\?.*)?$/, (route) =>
      route.fulfill({
        json: [
          {
            ...ato,
            documentoPrincipal: { ...ato.documentoPrincipal, nomeArquivo: 'edital-publicado.pdf' },
          },
        ],
      }),
    );
    await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await irAoPasso(page, 'Revisão e publicação', testInfo);

    await expect(page.locator('sel-anexo-edital').getByText('edital-publicado.pdf')).toBeVisible();
    const anexos = page.locator('sel-anexos-do-edital');
    await expect(anexos.getByText('Cronograma detalhado.pdf')).toBeVisible();
    await expect(anexos.getByText('modelo-de-recurso.pdf', { exact: false }).first()).toBeVisible();
    await expect(anexos.getByRole('textbox')).toHaveCount(0);
    await expect(
      anexos.getByRole('button', { name: /Abrir o anexo Cronograma detalhado/ }),
    ).toBeVisible();

    await semViolacaoNemTransbordo(page);
  });
});
