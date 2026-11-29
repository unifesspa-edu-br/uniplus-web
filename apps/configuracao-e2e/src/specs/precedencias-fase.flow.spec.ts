import { expect, test, type Page, type Route } from '@playwright/test';
import { mockCatalogoDeFases } from '../support/api-de-tipos-de-fase';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';
import { assertSemViolacoesGraves } from '../support/a11y';

/**
 * E2E funcional do cadastro de Precedência de fase (issue #497). Convenção do
 * repo: runtime-config e API mockados por `page.route`; autenticação real
 * (Keycloak) via projeto `fluxo-chromium` (auth-setup + storageState).
 */

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

const PRECEDENCIA_ID = '01960000-0000-7000-0000-0000000000a1';

const precedenciaSeed = {
  id: PRECEDENCIA_ID,
  antecessoraCodigo: 'INSCRICAO',
  sucessoraCodigo: 'HOMOLOGACAO_INSCRICOES',
  permiteSobreposicao: false,
  criadoEm: '2026-07-15T12:00:00Z',
};

const fasesSeed = [
  {
    id: 'fase-inscricao',
    codigo: 'INSCRICAO',
    nome: 'Inscrição',
    descricao: null,
    unidadeSugerida: null,
    agrupaEtapas: false,
    permitePedidoDeReenvio: false,
    baseLegal: null,
    criadoEm: '2026-06-10T12:00:00Z',
  },
  {
    id: 'fase-homologacao',
    codigo: 'HOMOLOGACAO_INSCRICOES',
    nome: 'Homologação',
    descricao: null,
    unidadeSugerida: null,
    agrupaEtapas: false,
    permitePedidoDeReenvio: true,
    baseLegal: null,
    criadoEm: '2026-06-10T12:00:00Z',
  },
];

async function jsonRoute(route: Route, body: unknown, status = 200): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return;
  }
  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  });
}

interface Capturado {
  readonly posts: unknown[];
  readonly postKeys: string[];
  readonly puts: unknown[];
  readonly deletedIds: string[];
}

function novoCapturado(): Capturado {
  return { posts: [], postKeys: [], puts: [], deletedIds: [] };
}

async function mockApi(
  page: Page,
  capturado: Capturado,
  lista: readonly unknown[],
  opcoes: { readonly criarStatus?: number; readonly criarBody?: unknown } = {},
): Promise<void> {
  await page.route(/\/api\/configuracao\/admin\/precedencias-fase\/[^/?]+$/, async (route) => {
    if (route.request().method() === 'DELETE') {
      const partes = route.request().url().split('/');
      capturado.deletedIds.push(partes[partes.length - 1] ?? '');
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    if (route.request().method() === 'PUT') {
      capturado.puts.push(route.request().postDataJSON());
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
  });
  await page.route(/\/api\/configuracao\/admin\/precedencias-fase(\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      capturado.posts.push(route.request().postDataJSON());
      capturado.postKeys.push(route.request().headers()['idempotency-key'] ?? '');
      const status = opcoes.criarStatus ?? 201;
      await route.fulfill({
        status,
        contentType: status >= 400 ? 'application/problem+json' : 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify(opcoes.criarBody ?? 'nova-precedencia-id'),
      });
      return;
    }
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
  });
  await page.route(/\/api\/configuracao\/precedencias-fase(\?.*)?$/, (route) =>
    jsonRoute(route, lista),
  );
  // A página lê o catálogo de fases para as opções e o cadastro de tipos de fase para marcar os que faltam.
  await mockCatalogoDeFases(page);
  await page.route(/\/api\/configuracao\/tipos-de-fase(\?.*)?$/, (route) =>
    jsonRoute(route, fasesSeed),
  );
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/precedencias-fase');
  await expect(page.getByRole('heading', { name: 'Precedência de Fase', level: 1 })).toBeVisible();
}

test.describe('Precedência de fase — CRUD (#497)', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('CA-01: lista as precedências vivas com antecessora e sucessora', async ({ page }) => {
    await mockApi(page, novoCapturado(), [precedenciaSeed]);
    await abrirPagina(page);

    // Escopado à tabela: os códigos também aparecem como <option> nos selects
    // do drawer, presentes no DOM desde a carga (modo inicia em 'criar').
    const linha = page.locator('tr[data-precedencia="INSCRICAO>HOMOLOGACAO_INSCRICOES"]');
    await expect(linha).toBeVisible();
    await expect(linha.getByText('INSCRICAO', { exact: true })).toBeVisible();
    await expect(linha.getByText('HOMOLOGACAO_INSCRICOES', { exact: true })).toBeVisible();
  });

  test('CA-02: cria uma precedência com fases distintas', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await page.locator('#cfg-precedencia-antecessora').selectOption('AVALIACAO');
    await page.locator('#cfg-precedencia-sucessora').selectOption('CLASSIFICACAO');
    await page.getByRole('button', { name: 'Criar precedência' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    // `toEqual` e não `toMatchObject`: o contrato de criação tem exatamente
    // estes três campos, e a asserção precisa falhar se um controle novo
    // vazar para o payload.
    expect(capturado.posts[0]).toEqual({
      antecessoraCodigo: 'AVALIACAO',
      sucessoraCodigo: 'CLASSIFICACAO',
      permiteSobreposicao: false,
    });
  });

  test('abrir edição e depois criação não vaza id nem valores da precedência editada', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [precedenciaSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', {
        name: `Editar precedência entre ${precedenciaSeed.antecessoraCodigo} e ${precedenciaSeed.sucessoraCodigo}`,
        exact: true,
      })
      .click();
    await expect(page.locator('#cfg-precedencia-antecessora')).toHaveValue('INSCRICAO');
    await page.getByRole('button', { name: 'Cancelar' }).click();

    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await page.locator('#cfg-precedencia-antecessora').selectOption('AVALIACAO');
    await page.locator('#cfg-precedencia-sucessora').selectOption('CLASSIFICACAO');
    await page.getByRole('button', { name: 'Criar precedência' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toEqual({
      antecessoraCodigo: 'AVALIACAO',
      sucessoraCodigo: 'CLASSIFICACAO',
      permiteSobreposicao: false,
    });
    expect(capturado.puts).toHaveLength(0);
  });

  test('CA-03: self-loop é barrado no client e não chega ao backend', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await page.locator('#cfg-precedencia-antecessora').selectOption('AVALIACAO');
    await page.locator('#cfg-precedencia-sucessora').selectOption('AVALIACAO');
    await page.getByRole('button', { name: 'Criar precedência' }).click();

    await expect(
      page.getByText('A fase sucessora não pode ser igual à antecessora.'),
    ).toBeVisible();
    expect(capturado.posts).toHaveLength(0);
    await expect(page.locator('#cfg-precedencia-fase-form')).toBeVisible();
  });

  test('CA-04: precedência duplicada (422) aparece no campo sucessora sem fechar o drawer', async ({
    page,
  }) => {
    await mockApi(page, novoCapturado(), [], {
      criarStatus: 422,
      criarBody: {
        type: 'https://uniplus.dev/erros/uniplus.configuracao.precedencia_fase.aresta_duplicada',
        title: 'Já existe uma aresta de precedência viva com este par de fases',
        status: 422,
        code: 'uniplus.configuracao.precedencia_fase.aresta_duplicada',
      },
    });
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await page.locator('#cfg-precedencia-antecessora').selectOption('INSCRICAO');
    await page.locator('#cfg-precedencia-sucessora').selectOption('HOMOLOGACAO_INSCRICOES');
    await page.getByRole('button', { name: 'Criar precedência' }).click();

    const campoSucessora = page.locator('#cfg-precedencia-sucessora').locator('..');
    await expect(
      campoSucessora.getByText('Já existe uma aresta de precedência viva com este par de fases'),
    ).toBeVisible();
    await expect(page.locator('#cfg-precedencia-fase-form')).toBeVisible();
  });

  test('CA-05: precedência que fecharia um ciclo (422) vira banner geral do drawer', async ({
    page,
  }) => {
    await mockApi(page, novoCapturado(), [], {
      criarStatus: 422,
      criarBody: {
        type: 'https://uniplus.dev/erros/uniplus.configuracao.precedencia_fase.ciclo_detectado',
        title: 'A aresta fecharia um ciclo no grafo de precedências',
        status: 422,
        code: 'uniplus.configuracao.precedencia_fase.ciclo_detectado',
      },
    });
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await page.locator('#cfg-precedencia-antecessora').selectOption('RESULTADO_FINAL');
    await page.locator('#cfg-precedencia-sucessora').selectOption('INSCRICAO');
    await page.getByRole('button', { name: 'Criar precedência' }).click();

    await expect(page.getByText('Não foi possível salvar')).toBeVisible();
    await expect(
      page.getByText('A aresta fecharia um ciclo no grafo de precedências'),
    ).toBeVisible();
    await expect(page.locator('#cfg-precedencia-fase-form')).toBeVisible();
  });

  test('CA-06: na edição o par é somente leitura e o PUT leva só a sobreposição', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [precedenciaSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', {
        name: `Editar precedência entre ${precedenciaSeed.antecessoraCodigo} e ${precedenciaSeed.sucessoraCodigo}`,
        exact: true,
      })
      .click();
    const antecessora = page.locator('#cfg-precedencia-antecessora');
    const sucessora = page.locator('#cfg-precedencia-sucessora');
    await expect(antecessora).toHaveAttribute('readonly', '');
    await expect(antecessora).toHaveValue('INSCRICAO');
    await expect(sucessora).toHaveAttribute('readonly', '');
    await expect(sucessora).toHaveValue('HOMOLOGACAO_INSCRICOES');

    await page.locator('#cfg-precedencia-sobreposicao').selectOption({ label: 'Sim' });
    await page.getByRole('button', { name: 'Salvar precedência' }).click();

    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).toEqual({ id: PRECEDENCIA_ID, permiteSobreposicao: true });
  });

  test('CA-07: remove uma precedência após confirmação no modal', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [precedenciaSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', {
        name: `Remover precedência entre ${precedenciaSeed.antecessoraCodigo} e ${precedenciaSeed.sucessoraCodigo}`,
        exact: true,
      })
      .click();
    const dialog = page.locator('dialog.uni-dialog[open]');
    await expect(dialog).toContainText('Cronogramas já publicados mantêm a ordem que tinham');
    await dialog.getByRole('button', { name: 'Remover' }).click();

    await expect.poll(() => capturado.deletedIds.length).toBe(1);
    expect(capturado.deletedIds[0]).toBe(PRECEDENCIA_ID);
  });

  test('corrigir o formulário após 422 reenvia com Idempotency-Key nova', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [], {
      criarStatus: 422,
      criarBody: {
        type: 'https://uniplus.dev/erros/uniplus.configuracao.precedencia_fase.aresta_duplicada',
        title: 'Já existe uma aresta de precedência viva com este par de fases',
        status: 422,
        code: 'uniplus.configuracao.precedencia_fase.aresta_duplicada',
      },
    });
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await page.locator('#cfg-precedencia-antecessora').selectOption('INSCRICAO');
    await page.locator('#cfg-precedencia-sucessora').selectOption('HOMOLOGACAO_INSCRICOES');
    await page.getByRole('button', { name: 'Criar precedência' }).click();
    await expect.poll(() => capturado.posts.length).toBe(1);

    // Correção e reenvio: o backend guarda a resposta 422 associada à chave, e
    // reusá-la devolveria `body_mismatch` em vez de processar o novo comando.
    await page.locator('#cfg-precedencia-sucessora').selectOption('AVALIACAO');
    await page.getByRole('button', { name: 'Criar precedência' }).click();

    await expect.poll(() => capturado.posts.length).toBe(2);
    expect(capturado.postKeys[0]).toBeTruthy();
    expect(capturado.postKeys[1]).not.toBe(capturado.postKeys[0]);
  });
});

// Bloco `axe`: acessibilidade WCAG 2.1 AA (sem violações serious/critical).
test.describe('Precedência de fase — acessibilidade axe-core (#497)', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('lista não tem violações serious/critical', async ({ page }) => {
    await mockApi(page, novoCapturado(), [precedenciaSeed]);
    await abrirPagina(page);
    await assertSemViolacoesGraves(page);
  });

  test('drawer de criação aberto não tem violações serious/critical', async ({ page }) => {
    await mockApi(page, novoCapturado(), [precedenciaSeed]);
    await abrirPagina(page);
    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await expect(page.locator('#cfg-precedencia-fase-form')).toBeVisible();
    await assertSemViolacoesGraves(page);
  });

  test('drawer com erro de campo não tem violações serious/critical', async ({ page }) => {
    await mockApi(page, novoCapturado(), []);
    await abrirPagina(page);
    await page.getByRole('button', { name: 'Nova precedência' }).first().click();
    await page.locator('#cfg-precedencia-antecessora').selectOption('AVALIACAO');
    await page.locator('#cfg-precedencia-sucessora').selectOption('AVALIACAO');
    await page.getByRole('button', { name: 'Criar precedência' }).click();
    await expect(
      page.getByText('A fase sucessora não pode ser igual à antecessora.'),
    ).toBeVisible();
    await assertSemViolacoesGraves(page);
  });

  test('modal de remoção aberto não tem violações serious/critical', async ({ page }) => {
    await mockApi(page, novoCapturado(), [precedenciaSeed]);
    await abrirPagina(page);
    await page
      .getByRole('button', {
        name: `Remover precedência entre ${precedenciaSeed.antecessoraCodigo} e ${precedenciaSeed.sucessoraCodigo}`,
        exact: true,
      })
      .click();
    await expect(page.locator('dialog.uni-dialog[open]')).toBeVisible();
    await assertSemViolacoesGraves(page);
  });
});
