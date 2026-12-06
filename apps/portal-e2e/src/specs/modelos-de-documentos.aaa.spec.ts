import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  assertAaaVisualContract,
  assertDocumentoSemRolagemVertical,
  assertReflowContract,
  assertTextSpacingResilience,
  runAxeWcagAAAApplicable,
} from '@uniplus/shared-e2e';
import { simularServicos } from '../support/servicos-simulados-sem-login';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  preferenciaDoProjeto,
} from '../support/preferencia-de-acessibilidade';

const modelos = [
  {
    nome: 'Declaração',
    descricao: 'Modelo para preencher.',
    tipoDeDocumento: 'Renda',
    codigoDoTipoDeDocumento: 'RENDA',
    arquivos: [
      { formato: 'PDF', tamanhoEmBytes: 122880, endereco: 'https://acervo.exemplo/a.pdf' },
      { formato: 'DOCX', tamanhoEmBytes: 46080, endereco: 'https://acervo.exemplo/a.docx' },
    ],
  },
];

async function abrir(
  page: Page,
  status: number,
  resposta: unknown,
  espera: Promise<void> = Promise.resolve(),
): Promise<void> {
  await simularServicos(page);
  await page.route('**/api/configuracao/modelos-documento', async (route) => {
    await espera;
    await route.fulfill({
      status,
      json: resposta,
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  await page.goto('/modelos-de-documentos');
}

async function acessibilidade(page: Page, info: TestInfo): Promise<void> {
  expect((await runAxeWcagAAAApplicable(page)).violations).toEqual([]);
  await assertAaaVisualContract(page, {
    fontMode: preferenciaDoProjeto(info.project.name).fonte,
  });
  await assertReflowContract(page);
  await assertDocumentoSemRolagemVertical(page);
  await assertTextSpacingResilience(page);
}

async function conferirCarregamento(page: Page, info: TestInfo): Promise<void> {
  let liberar!: () => void;
  const espera = new Promise<void>((resolve) => {
    liberar = resolve;
  });
  await abrir(page, 200, modelos, espera);
  await conferirPreferenciaAplicada(page, preferenciaDoProjeto(info.project.name));
  try {
    await expect(
      page.getByRole('status').filter({ hasText: 'Carregando modelos de documentos' }),
    ).toBeAttached();
  } finally {
    liberar();
  }
}

async function conferirLinksPorTeclado(page: Page): Promise<void> {
  await page
    .getByRole('heading', { name: 'Modelos de documentos', level: 1 })
    .evaluate((titulo) => {
      titulo.setAttribute('tabindex', '-1');
      (titulo as HTMLElement).focus();
    });
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Baixar Declaração (PDF, 120 KB)' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Baixar Declaração (DOCX, 45 KB)' })).toBeFocused();
}

test.describe('Modelos de documentos — gate AAA aplicável @aaa', () => {
  test.beforeEach(async ({ page }, info) => {
    await instalarPreferencia(page, preferenciaDoProjeto(info.project.name));
  });

  test('lista acessível e links alcançáveis pelo teclado', async ({ page }, info) => {
    await conferirCarregamento(page, info);
    await expect(page.getByRole('heading', { name: 'Declaração' })).toBeVisible();
    await conferirLinksPorTeclado(page);
    await acessibilidade(page, info);
    await info.attach('modelos-de-documentos', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
  });

  test('estado vazio é anunciado', async ({ page }, info) => {
    await abrir(page, 200, []);
    await conferirPreferenciaAplicada(page, preferenciaDoProjeto(info.project.name));
    await expect(page.locator('ui-empty-state [role="status"]')).toContainText(
      'Ainda não há modelos de documentos disponíveis',
    );
    await acessibilidade(page, info);
  });

  test('falha é anunciada', async ({ page }, info) => {
    await abrir(page, 503, { title: 'Falha' });
    await conferirPreferenciaAplicada(page, preferenciaDoProjeto(info.project.name));
    await expect(page.locator('ui-falha-de-leitura [role="alert"]')).toContainText(
      'Verifique sua conexão e tente novamente',
    );
    await acessibilidade(page, info);
  });
});
