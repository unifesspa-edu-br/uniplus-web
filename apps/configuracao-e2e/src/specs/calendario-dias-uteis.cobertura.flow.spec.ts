import { expect, test, type Page } from '@playwright/test';
import { assertSemViolacoesGraves } from '../support/a11y';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};
const ID = '019ff7ee-3c00-7976-860c-eb2f61c9b2d1';
const DIA = {
  id: '019ff7ee-3c00-7976-860c-eb2f61c9b203',
  abrangencia: { codigo: 'NACIONAL', rotulo: 'Nacional' },
  municipioIbge: null,
  municipioNome: null,
  municipioUf: null,
  uf: null,
  data: '2026-01-01',
  descricao: 'Feriado de teste',
};
const CALENDARIO = {
  id: ID,
  versaoDoCalendario: '2026.1',
  vigente: false,
  criadoEm: '2026-08-13T12:00:00Z',
  inicioDaCobertura: '2026-01-01',
  fimDaCobertura: '2026-12-31',
  diasNaoUteis: [DIA],
};
const PREFIXO = 'uniplus.configuracao.calendario_dias_uteis.';
const DETALHE =
  'Este calendário não declara o período que cobre. Cadastre um novo calendário com a cobertura e marque-o como vigente.';

async function simularApi(page: Page, semCobertura = false, recusa?: object) {
  const envios: unknown[] = [];
  const calendario = semCobertura
    ? { ...CALENDARIO, inicioDaCobertura: undefined, fimDaCobertura: undefined }
    : CALENDARIO;
  await page.route(
    /\/api\/configuracao\/calendarios-dias-uteis(\/[^/?]+)?(\?.*)?$/,
    async (route) => {
      const corpo = route.request().url().includes(ID) ? calendario : [calendario];
      await route.fulfill({ status: 200, headers: CABECALHOS, json: corpo });
    },
  );
  await page.route(/\/api\/configuracao\/admin\/calendarios-dias-uteis(\/.*)?$/, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CABECALHOS });
      return;
    }
    envios.push(route.request().postDataJSON());
    await route.fulfill({
      status: recusa ? 422 : 201,
      headers: CABECALHOS,
      contentType: recusa ? 'application/problem+json' : 'application/json',
      body: JSON.stringify(recusa ?? ID),
    });
  });
  return envios;
}

async function preencherNovo(page: Page) {
  await page.goto('/calendario-dias-uteis/novo');
  await page.getByLabel('Versão do dataset').fill('2027.1');
  await page.getByLabel('Primeiro dia coberto').fill('2027-01-01');
  await page.getByLabel('Último dia coberto').fill('2027-12-31');
  await page.getByRole('button', { name: 'Adicionar dia' }).click();
  await page.locator('#abrangencia-0').selectOption('NACIONAL');
  await page.locator('#data-0').fill('2027-01-01');
  await page.locator('#descricao-0').fill('Feriado de teste');
}

test.beforeEach(async ({ page }) => {
  await mockConfiguracaoRuntimeConfig(page);
});

test('cria calendário com período e dia no corpo enviado', async ({ page }) => {
  const envios = await simularApi(page);
  await preencherNovo(page);
  await page.getByRole('button', { name: 'Criar calendário' }).click();
  await expect(page).toHaveURL(/\/calendario-dias-uteis$/);
  expect(envios).toEqual([
    expect.objectContaining({
      versaoDoCalendario: '2027.1',
      inicioDaCobertura: '2027-01-01',
      fimDaCobertura: '2027-12-31',
      diasNaoUteis: [
        expect.objectContaining({
          data: '2027-01-01',
          descricao: 'Feriado de teste',
          abrangencia: 'NACIONAL',
        }),
      ],
    }),
  ]);
});

test('exige o último dia coberto antes de enviar', async ({ page }) => {
  const envios = await simularApi(page);
  await preencherNovo(page);
  const fim = page.getByLabel('Último dia coberto');
  await fim.fill('');
  await page.getByRole('button', { name: 'Criar calendário' }).click();
  await expect(fim).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Informe o último dia coberto pelo calendário.')).toBeVisible();
  expect(envios).toEqual([]);
});

test('recusa último dia anterior ao primeiro', async ({ page }) => {
  const envios = await simularApi(page);
  await preencherNovo(page);
  await page.getByLabel('Último dia coberto').fill('2026-12-31');
  await page.getByRole('button', { name: 'Criar calendário' }).click();
  await expect(
    page.getByText('O último dia coberto deve ser igual ou posterior ao primeiro dia coberto.'),
  ).toBeVisible();
  expect(envios).toEqual([]);
});

test('mostra no último dia a recusa de período invertido da API', async ({ page }) => {
  const codigo = PREFIXO + 'cobertura_invertida';
  await simularApi(page, false, {
    type: 'about:blank',
    status: 422,
    title: 'Período inválido',
    code: codigo,
    errors: [{ field: 'fimDaCobertura', code: codigo, message: 'Período recusado pela API.' }],
  });
  await preencherNovo(page);
  await page.getByRole('button', { name: 'Criar calendário' }).click();
  await expect(page.getByLabel('Último dia coberto')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Período recusado pela API.')).toBeVisible();
});

test('impede a vigência de calendário sem cobertura e mantém o botão focável', async ({ page }) => {
  const envios = await simularApi(page, true);
  await page.goto('/calendario-dias-uteis');
  await expect(page.getByText('Cobertura não declarada')).toBeVisible();
  const botao = page.getByRole('button', { name: 'Marcar vigente 2026.1' });
  await expect(botao).toHaveAttribute('aria-disabled', 'true');
  await botao.focus();
  await expect(botao).toBeFocused();
  await expect(botao).toHaveAccessibleDescription(/Crie um novo calendário com o período coberto/);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog', { name: 'Marcar calendário como vigente?' })).toHaveCount(
    0,
  );
  expect(envios).toEqual([]);
});

test('mostra no diálogo a recusa de vigência da API', async ({ page }) => {
  await simularApi(page, false, {
    type: 'about:blank',
    status: 422,
    code: PREFIXO + 'cobertura_nao_declarada',
    title: 'Calendário sem cobertura declarada',
    detail: DETALHE,
  });
  await page.goto('/calendario-dias-uteis');
  await page.getByRole('button', { name: 'Marcar vigente 2026.1' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Marcar calendário como vigente?' });
  await dialogo.getByRole('button', { name: 'Marcar vigente', exact: true }).click();
  await expect(dialogo.locator('p.field__error')).toHaveText(DETALHE);
  await expect(dialogo.locator('[role="status"]')).toContainText(DETALHE);
});

test('copia período e dias e deixa a versão vazia e focada', async ({ page }) => {
  const envios = await simularApi(page);
  await page.goto('/calendario-dias-uteis');
  await page.getByRole('link', { name: 'Criar calendário a partir de 2026.1' }).click();
  await expect(page).toHaveURL(new RegExp(`/calendario-dias-uteis/novo\\?copiarDe=${ID}`));
  const versao = page.getByLabel('Versão do dataset');
  await expect(versao).toHaveValue('');
  await expect(versao).toBeFocused();
  await expect(page.getByLabel('Primeiro dia coberto')).toHaveValue('2026-01-01');
  await expect(page.getByLabel('Último dia coberto')).toHaveValue('2026-12-31');
  await expect(page.locator('#abrangencia-0')).toHaveValue('NACIONAL');
  await expect(page.locator('#data-0')).toHaveValue('2026-01-01');
  await expect(page.locator('#descricao-0')).toHaveValue('Feriado de teste');
  await versao.fill('2026.2');
  await page.getByRole('button', { name: 'Criar calendário' }).click();
  await expect(page).toHaveURL(/\/calendario-dias-uteis$/);
  expect(envios).toEqual([
    expect.objectContaining({
      versaoDoCalendario: '2026.2',
      diasNaoUteis: [
        expect.objectContaining({
          abrangencia: 'NACIONAL',
          data: DIA.data,
          descricao: DIA.descricao,
        }),
      ],
    }),
  ]);
});

test('verifica acessibilidade do formulário e da lista sem cobertura', async ({ page }) => {
  await simularApi(page, true);
  await preencherNovo(page);
  await assertSemViolacoesGraves(page);
  await page.goto('/calendario-dias-uteis');
  await expect(page.getByText('Cobertura não declarada')).toBeVisible();
  await assertSemViolacoesGraves(page);
});
