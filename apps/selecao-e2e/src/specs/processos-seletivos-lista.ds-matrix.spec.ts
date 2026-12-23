import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import type { AxeResults } from 'axe-core';
import { instalarPreferencia, temaDoProject } from '../support/tema';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { conferirUltimaLinhaEPaginacao } from '../support/passos-da-lista-de-processos';
import { responderListaDeRascunhosVazia } from '../support/lista-de-rascunhos';

test.beforeEach(async ({ page }) => {
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  await responderListaDeRascunhosVazia(page);
});

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
  'access-control-expose-headers': 'Link',
};

const ROTA_LISTA = /\/api\/selecao\/processos-seletivos(\?.*)?$/;

const PROCESSOS = [
  {
    id: '019f41cf-69fd-759a-ac6d-09acabc1b027',
    nome: 'Processo Seletivo de Ingresso 2026.1 — Ampla Concorrência e Reserva de Vagas',
    tipoProcesso: {
      origemId: '019f41cf-69fd-759a-ac6d-09acabc1b028',
      codigo: 'REGULAR_UNIFICADO',
      nome: 'Processo Seletivo Regular Unificado',
    },
    situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
    criadoEm: '2026-08-20T13:23:42.707136+00:00',
  },
  {
    id: '019f41cf-69fd-759a-ac6d-09acabc1b099',
    nome: 'PSIQ 2026',
    tipoProcesso: {
      origemId: '019f41cf-69fd-759a-ac6d-09acabc1b100',
      codigo: 'INDIGENA_E_QUILOMBOLA',
      nome: 'Processo Seletivo Indígena e Quilombola',
    },
    situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
    criadoEm: '2026-08-21T09:10:00.000000+00:00',
  },
] as const;

/**
 * Matriz do Uni+ DS para a listagem de processos seletivos, nos viewports de
 * 320 px a TV e nos temas claro, escuro e de contraste.
 *
 * A listagem é o ponto de entrada do módulo e tem uma tabela, que é onde o
 * transbordo horizontal costuma aparecer: o nome de um processo é longo por
 * natureza, e a fixture usa um nome real para não medir uma tabela mais
 * estreita do que a que o operador vê.
 *
 * Os três estados assíncronos entram junto porque cada um monta um layout
 * diferente — e o vazio e o de erro não aparecem em nenhuma outra matriz.
 */
test.describe('Listagem de processos seletivos — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('não transborda horizontalmente com a tabela preenchida', async ({ page }) => {
    await responderLista(page, PROCESSOS);
    await page.goto('/processo-seletivo');
    await expect(page.getByRole('table')).toBeVisible();

    expect(await transbordo(page)).toBe(false);
  });

  test('abre o processo pelo nome, sublinhado e alcançado pelo teclado', async ({ page }) => {
    await responderLista(page, PROCESSOS);
    await page.goto('/processo-seletivo');
    const { id, nome, tipoProcesso } = PROCESSOS[1];
    const link = page.getByRole('link', { name: nome, exact: true });

    await expect(link).toHaveCSS('text-decoration-line', 'underline');
    await expect(page.getByRole('link', { name: tipoProcesso.nome })).toHaveCount(0);
    await tabularAte(page, link);
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(new RegExp(`/processo-seletivo/${id}$`));
  });

  test('em 320 px o nome longo quebra a linha, sem corte', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await responderLista(page, PROCESSOS);
    await page.goto('/processo-seletivo');
    const link = page.getByRole('link', { name: PROCESSOS[0].nome, exact: true });
    await expect(link).toBeVisible();

    expect(await linhasVisiveis(link)).toBeGreaterThan(1);
  });

  test('não transborda horizontalmente no estado vazio', async ({ page }) => {
    await responderLista(page, []);
    await page.goto('/processo-seletivo');
    await expect(
      page.getByRole('heading', { name: 'Nenhum processo seletivo cadastrado' }),
    ).toBeVisible();

    expect(await transbordo(page)).toBe(false);
  });

  test('não transborda horizontalmente quando a leitura falha', async ({ page }) => {
    await responderLista(page, null);
    await page.goto('/processo-seletivo');
    await expect(page.getByRole('alert')).toBeVisible();

    expect(await transbordo(page)).toBe(false);
  });

  /**
   * A tabela fica num `.panel` com `overflow: hidden`, dentro do `.page` que rola. Se o
   * host da página encolher abaixo do conteúdo, o painel corta as últimas linhas e o
   * rodapé de paginação, e o transbordo horizontal não acusa nada. A rolagem é a da roda
   * do mouse, como a do operador: `scrollIntoView` rolaria também o painel, que aceita
   * rolagem programática mesmo com `overflow: hidden`. `toBeInViewport` considera o
   * limitação visual dos ancestrais, então a linha cortada não conta como visível.
   */
  test('alcança a última linha e a paginação rolando a página', async ({ page }) => {
    const muitos = Array.from({ length: 60 }, (_, indice) => ({
      ...PROCESSOS[0],
      id: `019f41cf-69fd-759a-ac6d-${String(indice).padStart(12, '0')}`,
      nome: `Processo Seletivo ${indice + 1}`,
    }));
    await responderLista(
      page,
      muitos,
      '<http://localhost/api/selecao/processos-seletivos?cursor=pagina-2&direction=next>; rel="next"',
    );
    await page.goto('/processo-seletivo');
    await expect(page.getByRole('table')).toBeVisible();
    await conferirUltimaLinhaEPaginacao(page);
  });

  test('reúne as falhas das duas leituras sem transbordo ou violações', async ({ page }) => {
    await responderLista(page, null);
    await responderLista(
      page,
      null,
      undefined,
      /\/api\/selecao\/rascunhos-de-processos-seletivos(\?.*)?$/,
    );
    await page.goto('/processo-seletivo');
    await expect(page.getByRole('alert')).toHaveCount(1);
    await expect(
      page.getByText('Não foi possível carregar os processos seletivos e os processos importados'),
    ).toBeVisible();
    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('mantém um único landmark main', async ({ page }) => {
    await responderLista(page, PROCESSOS);
    await page.goto('/processo-seletivo');

    await expect(page.getByRole('main')).toHaveCount(1);
  });

  /**
   * O axe roda sobre a tabela preenchida e sobre o estado de erro: o alerta
   * tem papel e cor próprios, e é onde uma violação de contraste passaria sem
   * ser vista no tema de contraste.
   *
   * A asserção é sobre a coleção inteira. `impact` é severidade do axe, não
   * nível de conformidade: filtrar por ele deixaria passar violação de WCAG
   * 2.1 AA classificada como moderada, num teste que promete o contrário.
   */
  test('não viola WCAG 2.1 AA com a tabela preenchida', async ({ page }) => {
    await responderLista(page, PROCESSOS);
    await page.goto('/processo-seletivo');
    await expect(page.getByRole('table')).toBeVisible();

    const resultado = await runAxeWcagAA(page);

    expect(identificadoresDe(resultado)).toEqual([]);
  });

  test('não viola WCAG 2.1 AA quando a leitura falha', async ({ page }) => {
    await responderLista(page, null);
    await page.goto('/processo-seletivo');
    await expect(page.getByRole('alert')).toBeVisible();

    const resultado = await runAxeWcagAA(page);

    expect(identificadoresDe(resultado)).toEqual([]);
  });
});

/** Leva o foco ao alvo só com a tecla Tab. */
async function tabularAte(page: Page, alvo: Locator): Promise<void> {
  await expect(alvo).toBeVisible();
  for (let passo = 0; passo < 60; passo += 1) {
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(alvo).toBeFocused();
}

/**
 * Em quantas linhas o texto aparece; zero se algum canto de linha está cortado ou coberto. O
 * navegador só devolve o próprio elemento num ponto em que ele de fato aparece.
 */
async function linhasVisiveis(alvo: Locator): Promise<number> {
  await alvo.scrollIntoViewIfNeeded();
  return alvo.evaluate((elemento) => {
    const aparece = (x: number, y: number) => document.elementFromPoint(x, y) === elemento;
    const linhas = [...elemento.getClientRects()];
    const inteiras = linhas.every(({ left, right, top, bottom }) =>
      [left + 1, right - 1].every((x) => aparece(x, top + 1) && aparece(x, bottom - 1)),
    );
    return inteiras ? linhas.length : 0;
  });
}

/** `null` responde 503, para exercitar o estado de erro. */
async function responderLista(
  page: Page,
  itens: readonly unknown[] | null,
  link?: string,
  rota = ROTA_LISTA,
): Promise<void> {
  await page.route(rota, async (route: Route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    if (itens === null) {
      await route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        headers: CORS_HEADERS,
        body: JSON.stringify({
          type: 'about:blank',
          title: 'Serviço indisponível',
          status: 503,
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: link ? { ...CORS_HEADERS, link } : CORS_HEADERS,
      body: JSON.stringify(itens),
    });
  });
}

/**
 * Compara a largura rolável com a visível. Medir o `body` não basta: um filho
 * mais largo que a janela transborda sem alargar o elemento que o contém.
 */
async function transbordo(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const raiz = document.documentElement;
    return raiz.scrollWidth > raiz.clientWidth + 1;
  });
}

/** Falhar por id diz qual regra caiu; a coleção crua não. */
function identificadoresDe(resultado: AxeResults): string[] {
  return resultado.violations.map((violacao) => violacao.id);
}
