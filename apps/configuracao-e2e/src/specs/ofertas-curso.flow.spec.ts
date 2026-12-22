import { expect, test, type Page, type Route } from '@playwright/test';
import type { CursoDto } from '@uniplus/shared-data/configuracao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import {
  CODIGO_DA_OFERTA,
  IDENTIFICADOR_DA_OFERTA,
  LOCAL,
  OFERTA,
  UNIDADE,
  preencherCodigoDaOferta,
} from '../support/dados-de-oferta-de-curso';
import { reter } from '../support/escritas-retidas';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/**
 * E2E funcional do cadastro de Oferta de Curso (issue #389). Convenção do
 * repo: runtime-config e API mockados por `page.route`; autenticação real
 * (Keycloak) via projeto `fluxo-chromium` (auth-setup + storageState).
 */

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

const CURSO_ID = '01960000-0000-7000-0000-0000000000c1';
const LOCAL_ID = LOCAL.id;
const UNIDADE_ID = UNIDADE.id;
const OFERTA_ID = OFERTA.id;

const cursoSeed: JsonDaApi<CursoDto> = {
  id: CURSO_ID,
  codigo: 'ENG_CIV',
  nome: 'Engenharia Civil',
  grau: 'Bacharelado',
  nivelEnsino: 'Graduação',
  grupoAreaEnem: { codigo: 'TECNOLOGICA', rotulo: 'Tecnológica' },
  criadoEm: '2026-06-10T12:00:00Z',
};

const localSeed = LOCAL;
const unidadeSeed = UNIDADE;
const ofertaSeed = OFERTA;
const identificadorOfertaSeed = IDENTIFICADOR_DA_OFERTA;

/**
 * Marca um turno pelo gesto real do operador: o clique no rótulo. O
 * `input[type=checkbox]` do design system é visualmente oculto
 * (`opacity: 0; pointer-events: none`) e quem recebe o clique é o `label`,
 * então `check()` no input esperaria actionability indefinidamente.
 */
async function marcarTurno(page: Page, rotulo: string): Promise<void> {
  await page.locator('label.checkbox', { hasText: rotulo }).click();
  await expect(page.getByRole('checkbox', { name: rotulo })).toBeChecked();
}

async function jsonRoute(
  route: Route,
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return;
  }
  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: { ...CORS_HEADERS, ...headers },
    body: JSON.stringify(body),
  });
}

interface Capturado {
  readonly posts: unknown[];
  readonly puts: unknown[];
}

function novoCapturado(): Capturado {
  return { posts: [], puts: [] };
}

async function mockApi(
  page: Page,
  capturado: Capturado,
  ofertas: readonly unknown[],
): Promise<void> {
  await page.route(/\/api\/configuracao\/admin\/ofertas-curso\/[^/?]+$/, async (route) => {
    if (route.request().method() === 'PUT') {
      capturado.puts.push(route.request().postDataJSON());
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
  });
  await page.route(/\/api\/configuracao\/admin\/ofertas-curso(\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      capturado.posts.push(route.request().postDataJSON());
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify(OFERTA_ID),
      });
      return;
    }
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
  });
  await page.route(/\/api\/configuracao\/ofertas-curso(\?.*)?$/, (route) =>
    jsonRoute(route, ofertas),
  );
  await page.route(/\/api\/configuracao\/cursos(\?.*)?$/, (route) => jsonRoute(route, [cursoSeed]));
  await page.route(/\/api\/configuracao\/locais-oferta(\?.*)?$/, (route) =>
    jsonRoute(route, [localSeed]),
  );
  await page.route(/\/api\/organizacao\/unidades(\?.*)?$/, (route) =>
    jsonRoute(route, [unidadeSeed]),
  );
}

const CAMPOS_COM_OPCOES_DA_API = [
  'programaDeOferta',
  'formatoPedagogico',
  'regimeDeFuncionamento',
  'regimeDeTurno',
];

/** O envio só sai com todas as opções lidas da API: o teste espera por elas, não só pelas que usa. */
async function esperarAsOpcoesDaApi(page: Page): Promise<void> {
  for (const campo of CAMPOS_COM_OPCOES_DA_API) {
    await expect(page.locator(`[formControlName="${campo}"] option`).first()).toBeAttached();
  }
  await expect(page.locator('label.checkbox').first()).toBeAttached();
}

async function abrirNovaOferta(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Nova oferta de curso' }).first().click();
  await esperarAsOpcoesDaApi(page);
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/ofertas-curso');
  await expect(page.getByRole('heading', { name: 'Oferta de curso', level: 1 })).toBeVisible();
}

/** O código da oferta é o texto do botão que abre os detalhes, na coluna «Código». */
const codigoNaTabela = (page: Page) =>
  page.locator('td[data-label="Código"]').getByRole('button', {
    name: `Ver os detalhes da oferta de curso ${CODIGO_DA_OFERTA}`,
    exact: true,
  });

test.describe('Oferta de Curso — CRUD (#389)', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('CA-01/03/04: lista resolve rótulos de Curso, Grau e Local via lookup', async ({ page }) => {
    await mockApi(page, novoCapturado(), [ofertaSeed]);
    await abrirPagina(page);

    // `exact: true` é o que faz a asserção discriminar: sem ele o match é por
    // substring, e `'IGE'` passaria também com o rótulo antigo
    // `IGE — Instituto de Geociências e Engenharias`.
    await expect(page.getByRole('columnheader', { name: 'Código' })).toBeVisible();
    await expect(codigoNaTabela(page)).toBeVisible();
    await expect(codigoNaTabela(page)).toHaveText(CODIGO_DA_OFERTA);
    await expect(page.getByRole('columnheader', { name: 'Grau' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Engenharia Civil', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Bacharelado', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'IGE', exact: true })).toBeVisible();
    await expect(
      page.getByRole('cell', { name: 'Campus sede — Marabá', exact: true }),
    ).toBeVisible();
  });

  test('#789: exibe o total de ofertas cadastradas informado pela API', async ({ page }) => {
    await mockApi(page, novoCapturado(), [ofertaSeed]);
    // Registrada depois, a rota tem precedência sobre a de `mockApi`. O header
    // precisa estar em `Access-Control-Expose-Headers`, como a API faz, senão o
    // navegador o esconde da aplicação.
    await page.route(/\/api\/configuracao\/ofertas-curso(\?.*)?$/, (route) =>
      jsonRoute(route, [ofertaSeed], 200, {
        'access-control-expose-headers': 'X-Total-Count',
        'x-total-count': '42',
      }),
    );
    await abrirPagina(page);

    await expect(page.getByText('Total de ofertas cadastradas: 42', { exact: true })).toBeVisible();

    // CA-13: o indicador cabe no cabeçalho em 320 px sem rolagem horizontal.
    await page.setViewportSize({ width: 320, height: 900 });
    await expect(page.getByText('Total de ofertas cadastradas: 42', { exact: true })).toBeVisible();
    const estouraLargura = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(estouraLargura).toBe(false);
  });

  test('CA-04: cria oferta com os 3 vínculos e programa Regular (sem base legal)', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    await abrirPagina(page);

    await abrirNovaOferta(page);
    await preencherCodigoDaOferta(page, CODIGO_DA_OFERTA);
    await page.locator('#cfg-oferta-curso-id').selectOption(CURSO_ID);
    await page.locator('#cfg-oferta-local-id').selectOption(LOCAL_ID);
    await page.locator('#cfg-oferta-unidade-id').selectOption(UNIDADE_ID);
    await page.locator('[formControlName="regimeDeFuncionamento"]').selectOption('EXTENSIVO');
    await marcarTurno(page, 'Matutino');
    await page.getByRole('button', { name: 'Criar oferta' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toMatchObject({
      codigo: CODIGO_DA_OFERTA,
      cursoId: CURSO_ID,
      localOfertaId: LOCAL_ID,
      unidadeOfertanteOrigemId: UNIDADE_ID,
      regimeDeFuncionamento: 'EXTENSIVO',
      regimeDeTurno: 'REGULAR',
      turnos: ['MATUTINO'],
    });
  });

  test('CA-06: programa não-Regular exige base legal antes de salvar', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    await abrirPagina(page);

    await abrirNovaOferta(page);
    await preencherCodigoDaOferta(page, CODIGO_DA_OFERTA);
    await page.locator('#cfg-oferta-curso-id').selectOption(CURSO_ID);
    await page.locator('#cfg-oferta-local-id').selectOption(LOCAL_ID);
    await page.locator('#cfg-oferta-unidade-id').selectOption(UNIDADE_ID);
    await page.locator('[formControlName="programaDeOferta"]').selectOption('PARFOR');
    await page.locator('[formControlName="regimeDeFuncionamento"]').selectOption('EXTENSIVO');
    await marcarTurno(page, 'Matutino');

    await expect(page.locator('[formControlName="baseLegal"]')).toBeVisible();

    await page.getByRole('button', { name: 'Criar oferta' }).click();
    expect(capturado.posts.length).toBe(0);

    await page.locator('[formControlName="baseLegal"]').fill('Convênio Forma Pará nº 004/2020');
    await page.getByRole('button', { name: 'Criar oferta' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toMatchObject({ baseLegal: 'Convênio Forma Pará nº 004/2020' });
  });

  test('regime integral exige dois turnos, e o grupo é operável por teclado', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    await abrirPagina(page);

    await abrirNovaOferta(page);
    await preencherCodigoDaOferta(page, CODIGO_DA_OFERTA);
    await page.locator('#cfg-oferta-curso-id').selectOption(CURSO_ID);
    await page.locator('#cfg-oferta-local-id').selectOption(LOCAL_ID);
    await page.locator('#cfg-oferta-unidade-id').selectOption(UNIDADE_ID);
    await page.locator('[formControlName="regimeDeFuncionamento"]').selectOption('EXTENSIVO');
    await page.locator('[formControlName="regimeDeTurno"]').selectOption('INTEGRAL');

    // Marcação por teclado: foco no checkbox e barra de espaço — sem clique.
    const matutino = page.getByRole('checkbox', { name: 'Matutino' });
    await matutino.focus();
    await page.keyboard.press('Space');
    await expect(matutino).toBeChecked();

    await page.getByRole('button', { name: 'Criar oferta' }).click();
    expect(capturado.posts.length).toBe(0);
    await expect(page.getByText(/exige exatamente 2 turnos/i)).toBeVisible();
    // A recusa leva o foco ao primeiro campo inválido só depois da renderização; a mensagem já
    // estava na tela, então é o foco que mostra que o envio recusado terminou.
    await expect(matutino).toBeFocused();

    const vespertino = page.getByRole('checkbox', { name: 'Vespertino' });
    await vespertino.focus();
    await page.keyboard.press('Space');
    await expect(vespertino).toBeChecked();
    await page.getByRole('button', { name: 'Criar oferta' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toMatchObject({
      regimeDeTurno: 'INTEGRAL',
      turnos: ['MATUTINO', 'VESPERTINO'],
    });
  });

  test('o grupo de turnos tem rótulo acessível e não estoura a largura em 320 px', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    await page.setViewportSize({ width: 320, height: 900 });
    await abrirPagina(page);

    await abrirNovaOferta(page);

    await expect(page.getByRole('group', { name: /turnos/i })).toBeVisible();

    const estouraLargura = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(estouraLargura).toBe(false);
  });

  test('edição: os 3 vínculos aparecem como texto (sem select) e o payload não os inclui', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [ofertaSeed]);
    await abrirPagina(page);

    // As duas ações da linha mudam de forma idêntica (#835): o Remover fica
    // ancorado aqui porque nenhum outro spec o localiza pelo nome acessível.
    await expect(
      page.getByRole('button', {
        name: `Remover oferta de curso ${identificadorOfertaSeed}`,
        exact: true,
      }),
    ).toBeVisible();

    await page
      .getByRole('button', {
        name: `Editar oferta de curso ${identificadorOfertaSeed}`,
        exact: true,
      })
      .click();
    await esperarAsOpcoesDaApi(page);

    await expect(page.locator('#cfg-oferta-curso-id')).toHaveCount(0);
    await expect(page.getByText('Bacharelado · Graduação')).toBeVisible();

    await page.locator('[formControlName="codigoEmec"]').fill('999999');
    await page.getByRole('button', { name: 'Salvar oferta' }).click();

    await expect.poll(() => capturado.puts.length).toBe(1);
    const put = capturado.puts[0] as Record<string, unknown>;
    expect(put['cursoId']).toBeUndefined();
    expect(put['localOfertaId']).toBeUndefined();
    expect(put['unidadeOfertanteOrigemId']).toBeUndefined();
    expect(put['regimeDeFuncionamento']).toBe('EXTENSIVO');
    expect(put['codigo']).toBe(CODIGO_DA_OFERTA);
    expect(put['codigoEmec']).toBe('999999');
  });

  test('o envio com as opções ainda carregando avisa que espera, e grava depois que elas chegam', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    const opcoes = reter();
    await page.route(
      /\/api\/configuracao\/vocabularios\/programas-oferta(\?.*)?$/,
      async (route) => {
        await opcoes.retida;
        await route.fallback();
      },
    );
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Nova oferta de curso' }).first().click();
    await page.locator('form ~ [role="status"]').waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Criar oferta' }).click();

    await expect(page.locator('form ~ [role="status"]')).toHaveText(
      'Aguarde as opções carregarem para enviar.',
    );
    expect(capturado.posts.length).toBe(0);

    opcoes.liberar();
    await expect(page.locator('form ~ [role="status"]')).toHaveText('');
    await esperarAsOpcoesDaApi(page);
    await preencherCodigoDaOferta(page, CODIGO_DA_OFERTA);
    await page.locator('#cfg-oferta-curso-id').selectOption(CURSO_ID);
    await page.locator('#cfg-oferta-local-id').selectOption(LOCAL_ID);
    await page.locator('#cfg-oferta-unidade-id').selectOption(UNIDADE_ID);
    await page.locator('[formControlName="regimeDeFuncionamento"]').selectOption('EXTENSIVO');
    await marcarTurno(page, 'Matutino');
    await page.getByRole('button', { name: 'Criar oferta' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
  });
});
