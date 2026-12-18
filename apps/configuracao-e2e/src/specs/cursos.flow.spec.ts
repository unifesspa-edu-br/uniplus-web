import type { OfertaCursoDto } from '@uniplus/shared-data/configuracao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import { expect, test, type Page, type Route } from '@playwright/test';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/**
 * E2E funcional do cadastro de Curso (issue #389). Convenção do repo:
 * runtime-config e API mockados por `page.route`; autenticação real (Keycloak)
 * via projeto `fluxo-chromium` (auth-setup + storageState).
 */

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

const CURSO_ID = '01960000-0000-7000-0000-0000000000c1';

const cursoSeed = {
  id: CURSO_ID,
  codigo: 'ENG_CIV',
  nome: 'Engenharia Civil',
  grau: 'Bacharelado',
  nivelEnsino: 'Graduação',
  grupoAreaEnem: { codigo: 'TECNOLOGICA', rotulo: 'Tecnológica' },
  criadoEm: '2026-06-10T12:00:00Z',
};

/** Os grupos de área do ENEM como a API os devolve (código, rótulo, ordem). */
const GRUPOS_AREA_ENEM = [
  { codigo: 'TECNOLOGICA', rotulo: 'Tecnológica' },
  { codigo: 'HUMANISTICA_I', rotulo: 'Humanística I' },
  { codigo: 'HUMANISTICA_II', rotulo: 'Humanística II' },
  { codigo: 'SAUDE_E_BIOLOGICAS', rotulo: 'Saúde e Biológicas' },
] as const;

const ofertaSeed = {
  id: '01960000-0000-7000-0000-0000000000f1',
  codigo: 'ENGENHARIA_CIVIL_MARABA',
  cursoId: CURSO_ID,
  localOfertaId: '01960000-0000-7000-0000-0000000000d1',
  unidadeOfertante: {
    origemId: '01960000-0000-7000-0000-0000000000e1',
    sigla: 'IGE',
    nome: 'Instituto de Geociências e Engenharias',
    tipo: 'Instituto',
  },
  programaDeOferta: { codigo: 'REGULAR', rotulo: 'Regular' },
  formatoPedagogico: { codigo: 'PRESENCIAL', rotulo: 'Presencial' },
  regimeDeFuncionamento: { codigo: 'EXTENSIVO', rotulo: 'Extensivo' },
  regimeDeTurno: { codigo: 'REGULAR', rotulo: 'Regular' },
  turnos: [{ codigo: 'MATUTINO', rotulo: 'Matutino' }],
  codigoEmec: '123456',
  codigoNoSistemaAcademico: null,
  identificadorDoCursoNoSistemaAcademico: null,
  vagasAnuaisAutorizadas: 40,
  baseLegal: null,
  atoAutorizacaoMec: null,
  criadoEm: '2026-06-10T12:00:00Z',
} satisfies JsonDaApi<OfertaCursoDto>;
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
  readonly deletedIds: string[];
  readonly ofertaCursoIds: string[];
  readonly listaUrls: string[];
}

function novoCapturado(): Capturado {
  return { posts: [], deletedIds: [], ofertaCursoIds: [], listaUrls: [] };
}

async function mockApi(
  page: Page,
  capturado: Capturado,
  lista: readonly unknown[],
  opcoes: {
    readonly criarStatus?: number;
    readonly criarBody?: unknown;
    readonly deleteStatus?: number;
    readonly deleteBody?: unknown;
    readonly ofertas?: readonly unknown[];
  } = {},
): Promise<void> {
  await page.route(/\/api\/configuracao\/admin\/cursos\/[^/?]+$/, async (route) => {
    if (route.request().method() === 'DELETE') {
      const partes = route.request().url().split('/');
      capturado.deletedIds.push(partes[partes.length - 1] ?? '');
      await route.fulfill({
        status: opcoes.deleteStatus ?? 204,
        contentType: opcoes.deleteBody ? 'application/problem+json' : undefined,
        headers: CORS_HEADERS,
        body: opcoes.deleteBody ? JSON.stringify(opcoes.deleteBody) : undefined,
      });
      return;
    }
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
  });
  await page.route(/\/api\/configuracao\/admin\/cursos(\?.*)?$/, async (route) => {
    if (route.request().method() === 'POST') {
      capturado.posts.push(route.request().postDataJSON());
      const status = opcoes.criarStatus ?? 201;
      await route.fulfill({
        status,
        contentType: status >= 400 ? 'application/problem+json' : 'application/json',
        headers: CORS_HEADERS,
        body: JSON.stringify(opcoes.criarBody ?? 'novo-curso-id'),
      });
      return;
    }
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
  });
  await page.route(/\/api\/configuracao\/ofertas-curso(\?.*)?$/, async (route) => {
    const cursoId = new URL(route.request().url()).searchParams.get('cursoId');
    if (cursoId !== null) {
      capturado.ofertaCursoIds.push(cursoId);
    }
    await jsonRoute(route, opcoes.ofertas ?? []);
  });
  await page.route(/\/api\/configuracao\/vocabularios\/grupos-area-enem$/, (route) =>
    jsonRoute(route, GRUPOS_AREA_ENEM),
  );
  await page.route(/\/api\/configuracao\/cursos(\?.*)?$/, (route) => {
    if (route.request().method() === 'GET') {
      capturado.listaUrls.push(route.request().url());
    }
    return jsonRoute(route, lista);
  });
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/cursos');
  await expect(page.getByRole('heading', { name: 'Curso', level: 1 })).toBeVisible();
}

test.describe('Curso — CRUD (#389)', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('CA-01: lista cursos vivos', async ({ page }) => {
    await mockApi(page, novoCapturado(), [cursoSeed]);
    await abrirPagina(page);

    await expect(page.getByText('ENG_CIV')).toBeVisible();
    await expect(page.getByText('Engenharia Civil')).toBeVisible();
  });

  test('CA-01/CA-14a: apresenta os cursos fora da ordem dos ids em ordem alfabética, sem enviar sort', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    // A API devolve por nome (ordem alfabética padrão); a Web só apresenta.
    await mockApi(page, capturado, [
      {
        ...cursoSeed,
        id: '01960000-0000-7000-0000-0000000000c9',
        codigo: 'ADM',
        nome: 'Administração',
      },
      {
        ...cursoSeed,
        id: '01960000-0000-7000-0000-0000000000c1',
        codigo: 'ZOO',
        nome: 'Zootecnia',
      },
    ]);
    await abrirPagina(page);

    const nomes = await page.locator('table tbody td[data-label="Nome"]').allTextContents();
    expect(nomes.map((n) => n.trim())).toEqual(['Administração', 'Zootecnia']);

    // A apresentação padrão não envia sort (nem o parâmetro antigo ordenarPor).
    for (const url of capturado.listaUrls) {
      const params = new URL(url).searchParams;
      expect(params.has('sort')).toBe(false);
      expect(params.has('ordenarPor')).toBe(false);
    }
  });

  test('CA-02: cria curso com código único, nome, grau e nível válidos', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, []);
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Novo curso' }).first().click();
    await page.locator('[formControlName="codigo"]').fill('ADM');
    await page.locator('[formControlName="nome"]').fill('Administração');
    await page.locator('[formControlName="grau"]').fill('Bacharelado');
    await page.locator('[formControlName="nivelEnsino"]').fill('Graduação');
    await page.getByRole('button', { name: 'Criar curso' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toMatchObject({ codigo: 'ADM', nome: 'Administração' });
  });

  test('grupo de área do ENEM: a tabela mostra o rótulo e o curso grava o grupo pelo código', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [cursoSeed]);
    await abrirPagina(page);

    await expect(page.locator('table tbody td[data-label="Grupo ENEM"]')).toHaveText('Tecnológica');

    await page.getByRole('button', { name: 'Novo curso' }).first().click();
    await page.locator('[formControlName="codigo"]').fill('DIR');
    await page.locator('[formControlName="nome"]').fill('Direito');
    await page.locator('[formControlName="grau"]').fill('Bacharelado');
    await page.locator('[formControlName="nivelEnsino"]').fill('Graduação');
    const grupo = page.getByLabel('Grupo de área do ENEM');
    await expect(grupo.locator('option')).toHaveText([
      'Não classificado',
      ...GRUPOS_AREA_ENEM.map((opcao) => opcao.rotulo),
    ]);
    await grupo.selectOption({ label: 'Humanística I' });
    await page.getByRole('button', { name: 'Criar curso' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toMatchObject({ codigo: 'DIR', grupoAreaEnem: 'HUMANISTICA_I' });
  });

  test('CA-03: código duplicado (409) é rejeitado com erro inline sem fechar o drawer', async ({
    page,
  }) => {
    await mockApi(page, novoCapturado(), [], {
      criarStatus: 409,
      criarBody: {
        type: 'https://uniplus.dev/erros/uniplus.configuracao.curso.codigo_ja_existe',
        title: 'Já existe um curso ativo com este código',
        status: 409,
        code: 'uniplus.configuracao.curso.codigo_ja_existe',
      },
    });
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Novo curso' }).first().click();
    await page.locator('[formControlName="codigo"]').fill('ENG_CIV');
    await page.locator('[formControlName="nome"]').fill('Engenharia Civil (dup)');
    await page.locator('[formControlName="grau"]').fill('Bacharelado');
    await page.locator('[formControlName="nivelEnsino"]').fill('Graduação');
    await page.getByRole('button', { name: 'Criar curso' }).click();

    await expect(page.getByText('Já existe um curso ativo com este código')).toBeVisible();
    await expect(page.locator('#cfg-curso-form')).toBeVisible();
  });

  test('CA-08/#435: remoção bloqueada (409) abre o drawer de Ofertas com o preview do bloqueio', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [cursoSeed], {
      deleteStatus: 409,
      deleteBody: {
        type: 'https://uniplus.dev/erros/uniplus.configuracao.curso.remocao_bloqueada_por_oferta_curso',
        title: 'Não é possível remover um curso referenciado por uma oferta de curso ativa',
        status: 409,
        code: 'uniplus.configuracao.curso.remocao_bloqueada_por_oferta_curso',
      },
      ofertas: [ofertaSeed],
    });
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Remover curso ${cursoSeed.codigo}`, exact: true })
      .click();
    const confirm = page.locator('dialog.uni-dialog[open]');
    await confirm.getByRole('button', { name: 'Remover' }).click();

    // Em vez de reabrir o confirm, o fluxo abre o drawer de Ofertas com a
    // mensagem que a API retornou e lista a oferta que bloqueia a remoção — o
    // operador vê exatamente o que impede a exclusão (#435, CA2).
    const drawer = page.locator('dialog.uni-drawer');
    await expect(drawer.getByRole('heading', { name: 'Ofertas de ENG_CIV' })).toBeVisible();
    await expect(drawer.getByText('Remoção bloqueada')).toBeVisible();
    await expect(
      drawer.getByText(
        'Não é possível remover um curso referenciado por uma oferta de curso ativa',
      ),
    ).toBeVisible();
    await expect(drawer.getByText('Instituto de Geociências e Engenharias')).toBeVisible();
    await expect.poll(() => capturado.ofertaCursoIds).toContain(CURSO_ID);
  });

  test('#435: ação "Ofertas" abre o drawer e lista as ofertas vivas do curso via cursoId', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [cursoSeed], { ofertas: [ofertaSeed] });
    await abrirPagina(page);

    await page.getByRole('button', { name: `Ofertas de ${cursoSeed.codigo}`, exact: true }).click();

    const drawer = page.locator('dialog.uni-drawer');
    await expect(drawer.getByRole('heading', { name: 'Ofertas de ENG_CIV' })).toBeVisible();
    await expect(drawer.getByText('Instituto de Geociências e Engenharias')).toBeVisible();
    await expect.poll(() => capturado.ofertaCursoIds).toContain(CURSO_ID);
  });

  test('remove um curso sem oferta viva após confirmação', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [cursoSeed]);
    await abrirPagina(page);

    await page
      .getByRole('button', { name: `Remover curso ${cursoSeed.codigo}`, exact: true })
      .click();
    await page.locator('dialog.uni-dialog[open]').getByRole('button', { name: 'Remover' }).click();

    await expect.poll(() => capturado.deletedIds.length).toBe(1);
    expect(capturado.deletedIds[0]).toBe(CURSO_ID);
  });

  test('Cenário BDD: voltar depois de a listagem expirar recarrega do começo e avisa', async ({
    page,
  }) => {
    const cursoB = {
      ...cursoSeed,
      id: '01960000-0000-7000-0000-0000000000c2',
      codigo: 'ZOO',
      nome: 'Zootecnia',
    };
    const listaUrls: string[] = [];
    await page.route(/\/api\/configuracao\/cursos(\?.*)?$/, async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }
      const url = new URL(route.request().url());
      listaUrls.push(url.toString());
      // Cursor de continuação → 410 (expirado). Sem cursor → primeira página.
      if (url.searchParams.has('cursor')) {
        await route.fulfill({
          status: 410,
          contentType: 'application/problem+json',
          headers: CORS_HEADERS,
          body: JSON.stringify({
            type: 'https://uniplus.dev/erros/uniplus.cursor.expirado',
            title: 'Cursor de paginação expirado',
            status: 410,
            code: 'uniplus.cursor.expirado',
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: {
          ...CORS_HEADERS,
          'access-control-expose-headers': 'link',
          Link: `<${url.origin}/api/configuracao/cursos?cursor=pagina-2&direction=next>; rel="next"`,
        },
        body: JSON.stringify([cursoSeed, cursoB]),
      });
    });
    await abrirPagina(page);
    await expect(page.locator('table tbody tr')).toHaveCount(2);

    await page.locator('[data-pager="next"]').click();

    // Em vez de tela vazia: recarrega sem cursor e avisa que a consulta expirou.
    await expect(
      page.getByTestId('notification-host-title').filter({ hasText: 'a consulta expirou' }),
    ).toBeVisible();
    await expect(page.locator('table tbody tr')).toHaveCount(2);
    expect(listaUrls.some((u) => !new URL(u).searchParams.has('cursor'))).toBe(true);
  });

  test('busca por código/nome dispara GET server-side com ?q após o debounce', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApi(page, capturado, [cursoSeed]);
    await abrirPagina(page);
    await expect(page.locator('table tbody tr')).toHaveCount(1);

    await page.getByRole('searchbox', { name: 'Buscar curso' }).fill('civil');

    await expect
      .poll(() => capturado.listaUrls.some((u) => new URL(u).searchParams.get('q') === 'civil'))
      .toBe(true);

    // uma request por rajada, não uma por tecla digitada
    const comQ = capturado.listaUrls.filter((u) => new URL(u).searchParams.has('q'));
    expect(comQ.length).toBeLessThanOrEqual(2);
    expect(new URL(comQ[comQ.length - 1]).searchParams.has('cursor')).toBe(false);
  });
});
