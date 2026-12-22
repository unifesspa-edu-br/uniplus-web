import { expect, test, type Page, type Route } from '@playwright/test';
import { registrarAnuncios, runAxeWcagAA } from '@uniplus/shared-e2e';
import { tipoFase } from '../support/api-de-tipos-de-fase';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/**
 * E2E funcional da tela de Tipo de fase (issues #393, #698). Convenção do repo:
 * runtime-config e API mockados por `page.route`; autenticação real (Keycloak)
 * via projeto `fluxo-chromium` (auth-setup + storageState).
 *
 * Issue #698: a interface comum não cria tipo de fase — só lista, filtra,
 * edita e remove. O endpoint de criação continua existindo na API, mas a tela
 * nunca o aciona.
 */

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

const FASE_ID = '01960000-0000-7000-0000-0000000000f1';

const faseSeed = tipoFase({
  id: FASE_ID,
  agrupaEtapas: true,
  admiteAgruparEtapas: true,
});

const UNIDADE_CGA = {
  id: '01960000-0000-7000-0000-0000000000a2',
  nome: 'Centro de Gestão Acadêmica',
  alias: null,
  slug: 'cga',
  sigla: 'CGA',
  codigo: 'CGA',
  unidadeSuperiorId: null,
  tipo: 'PROREITORIA',
  unidadeAcademica: false,
  vigenciaInicio: '2020-01-01',
  vigenciaFim: null,
  criadoEm: '2020-01-01T00:00:00Z',
  cidadeCodigoIbge: null,
  cidadeNome: null,
  cidadeUf: null,
};

const faseIsencaoSeed = tipoFase({
  id: '01960000-0000-7000-0000-0000000000f2',
  codigo: 'SOLICITACAO_ISENCAO',
  nome: 'Solicitação de isenção',
  agrupaEtapas: false,
  coletaInscricao: false,
  coletaSolicitacaoIsencao: true,
});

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
  readonly puts: unknown[];
  readonly deletedIds: string[];
}

function novoCapturado(): Capturado {
  return { posts: [], puts: [], deletedIds: [] };
}

async function mockApi(page: Page, capturado: Capturado, lista: readonly unknown[]): Promise<void> {
  await page.route(/\/api\/configuracao\/admin\/tipos-de-fase\/[^/?]+$/, async (route) => {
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
  await page.route(/\/api\/configuracao\/admin\/tipos-de-fase(\?.*)?$/, async (route) => {
    // A tela não deve criar fases (issue #698); a rota existe só para flagrar
    // uma regressão que volte a emitir o POST.
    if (route.request().method() === 'POST') {
      capturado.posts.push(route.request().postDataJSON());
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify('nova-fase-id'),
      });
      return;
    }
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
  });
  await page.route(/\/api\/configuracao\/tipos-de-fase(\?.*)?$/, (route) =>
    jsonRoute(route, lista),
  );
  await page.route(/\/api\/organizacao\/unidades(\?.*)?$/, (route) =>
    jsonRoute(route, [UNIDADE_CGA]),
  );
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/tipos-de-fase');
  await expect(page.getByRole('heading', { name: 'Tipo de fase', level: 1 })).toBeVisible();
}

test.describe('Tipo de fase — sem criação pela interface (#698)', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('CA-12 / CA-10: lista fases vivas e mantém o aviso do catálogo institucional', async ({
    page,
  }) => {
    await mockApi(page, novoCapturado(), [faseSeed]);
    await abrirPagina(page);

    // O drawer inicia fechado e não há mais `<select>` de código: o código só
    // aparece na tabela.
    await expect(page.locator('table').getByText('AVALIACAO')).toBeVisible();
    await expect(page.getByText('Códigos definidos pelo catálogo institucional')).toBeVisible();
    await expect(
      page.getByText('Os tipos de fase e seus códigos são definidos pela instituição.'),
    ).toBeVisible();
  });

  test('CA-01 / CA-03 / CA-04: não há ação para criar um tipo de fase', async ({ page }) => {
    await mockApi(page, novoCapturado(), [faseSeed]);
    await abrirPagina(page);

    await expect(page.getByRole('button', { name: 'Novo tipo de fase' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Novo tipo de fase' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Criar tipo de fase' })).toHaveCount(0);
  });

  test('CA-02 / CA-16: estado vazio informa sem sugerir cadastrar a primeira fase', async ({
    page,
  }) => {
    const anuncios = await registrarAnuncios(page);
    await mockApi(page, novoCapturado(), []);
    await abrirPagina(page);

    const listaVazia = page.locator('ui-empty-state');
    await expect(listaVazia.locator('.empty-state__desc')).toBeVisible();
    await expect(listaVazia.locator('.empty-state__desc')).toContainText(
      'catálogo de fases é definido pela instituição',
    );
    await expect(listaVazia.getByRole('status')).toBeAttached();
    await expect
      .poll(anuncios)
      .toEqual([
        expect.stringMatching(/^Nenhum tipo de fase disponível\. .*definido pela instituição/),
      ]);
    await expect(page.getByRole('button', { name: 'Novo tipo de fase' })).toHaveCount(0);
  });

  test('CA-05 / CA-06 / CA-07 / CA-14: edição abre o drawer, código é readonly e salva via PUT', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [faseSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Editar tipo de fase ${faseSeed.codigo}`, exact: true })
      .click();
    await expect(page.getByText('Editar tipo de fase')).toBeVisible();

    const codigoInput = page.locator('[formControlName="codigo"]');
    await expect(codigoInput).toHaveAttribute('readonly', '');
    await expect(codigoInput).toHaveValue('AVALIACAO');

    await page.locator('[formControlName="nome"]').fill('Avaliação (revisada)');
    await page.getByRole('button', { name: 'Salvar tipo de fase' }).click();

    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).not.toHaveProperty('codigo');
    expect(capturado.puts[0]).toMatchObject({ nome: 'Avaliação (revisada)' });
    expect(capturado.posts).toHaveLength(0);
  });

  for (const [origem, rotulo, outra, rotuloDaOutra] of [
    ['NO_EDITAL', 'No edital', 'NA_EXECUCAO', 'Na execucao'],
    ['NA_EXECUCAO', 'Na execucao', 'NO_EDITAL', 'No edital'],
  ] as const) {
    test(`a origem da data ${rotulo} segue no comando de atualização como ${origem}`, async ({
      page,
    }) => {
      const capturado = novoCapturado();
      await mockApi(page, capturado, [
        tipoFase({ ...faseSeed, origemData: { codigo: outra, rotulo: rotuloDaOutra } }),
      ]);
      await abrirPagina(page);

      await page
        .getByRole('button', { name: `Editar tipo de fase ${faseSeed.codigo}`, exact: true })
        .click();
      const campo = page.getByLabel('Origem da data');
      await expect(campo.getByRole('option', { name: 'No edital' })).toHaveCount(1);
      await expect(campo.getByRole('option', { name: 'Na execucao' })).toHaveCount(1);
      await campo.selectOption(origem);
      await expect(campo.locator('option:checked')).toHaveText(rotulo);
      await page.getByRole('button', { name: 'Salvar tipo de fase' }).click();

      await expect.poll(() => capturado.puts.length).toBe(1);
      expect(capturado.puts[0]).toMatchObject({ origemData: origem });
    });
  }

  test('a ajuda da origem da data não cita terceiro, MEC nem SiSU', async ({ page }) => {
    await mockApi(page, novoCapturado(), [faseSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Editar tipo de fase ${faseSeed.codigo}`, exact: true })
      .click();
    const ajuda = page
      .locator('label.field', { hasText: 'Origem da data' })
      .locator('.field__hint');
    await expect(ajuda).toContainText('quando a data será definida');
    await expect(ajuda).not.toContainText(/terceiro|MEC|SiSU/i);
  });

  test('a lista mostra a unidade sugerida de cada fase, sem dono típico em lugar nenhum', async ({
    page,
  }) => {
    const comSugestao = {
      ...faseSeed,
      unidadeSugerida: {
        origemId: UNIDADE_CGA.id,
        sigla: 'CGA',
        slug: 'cga',
        nome: UNIDADE_CGA.nome,
      },
    };
    await mockApi(page, novoCapturado(), [comSugestao, faseIsencaoSeed]);
    await abrirPagina(page);

    await expect(page.getByRole('columnheader', { name: 'Unidade sugerida' })).toBeVisible();
    await expect(page.locator('td[data-label="Unidade sugerida"]')).toHaveText([
      /^CGA,\s*Centro de Gestão Acadêmica$/,
      /^—\s*Sem unidade sugerida$/,
    ]);
    await expect(page.getByText(/dono típico/i)).toHaveCount(0);
  });

  test('a unidade sugerida escolhida vai no comando', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [faseSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Editar tipo de fase ${faseSeed.codigo}`, exact: true })
      .click();
    const campo = page.locator('[formControlName="unidadeSugeridaId"]');
    await expect(
      campo.getByRole('option', { name: 'CGA — Centro de Gestão Acadêmica' }),
    ).toHaveCount(1);
    expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);

    await campo.selectOption({ label: 'CGA — Centro de Gestão Acadêmica' });
    await page.getByRole('button', { name: 'Salvar tipo de fase' }).click();
    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).toMatchObject({ unidadeSugeridaId: UNIDADE_CGA.id });
  });

  test('limpar a unidade sugerida de uma fase que já tem sugestão a retira', async ({ page }) => {
    const capturado = novoCapturado();
    const comSugestao = {
      ...faseSeed,
      unidadeSugerida: {
        origemId: UNIDADE_CGA.id,
        sigla: 'CGA',
        slug: 'cga',
        nome: UNIDADE_CGA.nome,
      },
    };
    await mockApi(page, capturado, [comSugestao]);
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Editar tipo de fase ${faseSeed.codigo}`, exact: true })
      .click();
    const campo = page.locator('[formControlName="unidadeSugeridaId"]');
    await expect(campo).toHaveValue(UNIDADE_CGA.id);

    await campo.selectOption({ label: 'Nenhuma' });
    await page.getByRole('button', { name: 'Salvar tipo de fase' }).click();
    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).toMatchObject({ unidadeSugeridaId: null });
  });

  test('editar a fase de isenção deriva a marca de isenção e esconde a coleta de inscrição', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [faseIsencaoSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Editar tipo de fase ${faseIsencaoSeed.codigo}`, exact: true })
      .click();

    // A marca de isenção pertence a essa fase e só a ela, e as duas janelas são
    // exclusivas — o formulário deriva ambas do código.
    await expect(page.getByTestId('cfg-fase-coleta-isencao')).toHaveValue('Sim');
    await expect(page.locator('[formControlName="coletaInscricao"]')).toBeHidden();

    await page.getByRole('button', { name: 'Salvar tipo de fase' }).click();

    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).toMatchObject({
      coletaSolicitacaoIsencao: true,
      coletaInscricao: false,
    });
    expect(capturado.posts).toHaveLength(0);
  });

  test('CA-15: remove um tipo de fase após confirmação', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [faseSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Remover tipo de fase ${faseSeed.codigo}`, exact: true })
      .click();
    const dialog = page.locator('dialog.uni-dialog[open]');
    await expect(dialog).toContainText('Os cronogramas existentes manterão os dados que já tinham');
    await dialog.getByRole('button', { name: 'Remover' }).click();

    await expect.poll(() => capturado.deletedIds.length).toBe(1);
    expect(capturado.deletedIds[0]).toBe(FASE_ID);
    expect(capturado.posts).toHaveLength(0);
  });
});
