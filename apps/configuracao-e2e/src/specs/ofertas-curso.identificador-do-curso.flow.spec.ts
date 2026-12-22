import { expect, test, type Page, type Route } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { CURSO, LOCAL, OFERTA, UNIDADE } from '../support/dados-de-oferta-de-curso';
import { responder, responderPreflight, servirLeitura } from '../support/escritas-retidas';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/**
 * Identificador do curso no sistema acadêmico: a alteração da oferta substitui o cadastro inteiro,
 * e por isso a tela devolve o identificador gravado. API mockada por `page.route`; autenticação real
 * pelo projeto `fluxo-chromium`.
 */

const OFERTA_COM_IDENTIFICADOR = {
  ...OFERTA,
  identificadorDoCursoNoSistemaAcademico: '2876500',
};
const DICA = 'É o identificador que o SIGAA usa para este curso no envio dos novos alunos.';

async function mockApi(page: Page): Promise<unknown[]> {
  const envios: unknown[] = [];
  await servirLeitura(page, /\/api\/configuracao\/ofertas-curso(\?.*)?$/, [
    OFERTA_COM_IDENTIFICADOR,
  ]);
  await servirLeitura(page, /\/api\/configuracao\/cursos(\?.*)?$/, [CURSO]);
  await servirLeitura(page, /\/api\/configuracao\/locais-oferta(\?.*)?$/, [LOCAL]);
  await servirLeitura(page, /\/api\/organizacao\/unidades(\?.*)?$/, [UNIDADE]);
  await page.route(/\/api\/configuracao\/admin\/ofertas-curso(\/[^/?]+)?(\?.*)?$/, (route) =>
    registrarEnvio(route, envios),
  );
  return envios;
}

async function registrarEnvio(route: Route, envios: unknown[]): Promise<void> {
  if (route.request().method() === 'OPTIONS') return responderPreflight(route);
  envios.push(route.request().postDataJSON());
  await responder(route, { status: 204 });
}

const campo = (page: Page) =>
  page.getByRole('textbox', {
    name: 'Identificador do curso no sistema acadêmico',
    exact: true,
  });

async function abrirEdicao(page: Page): Promise<void> {
  await page.goto('/ofertas-curso');
  await page.getByRole('button', { name: /^Editar oferta de curso/ }).click();
  await expect(campo(page)).toBeVisible();
}

test.describe('Oferta de curso — identificador do curso no sistema acadêmico', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('alterar outro campo mantém o identificador gravado', async ({ page }) => {
    const envios = await mockApi(page);
    await abrirEdicao(page);
    await page.locator('input[formcontrolname="codigoEmec"]').fill('654321');
    await page.getByRole('button', { name: 'Salvar oferta' }).click();

    await expect.poll(() => envios.length).toBe(1);
    expect(envios[0]).toMatchObject({
      codigoEmec: '654321',
      identificadorDoCursoNoSistemaAcademico: '2876500',
    });
  });

  test('o campo vem depois do Código SGA no teclado, com rótulo e dica, sem violação WCAG', async ({
    page,
  }) => {
    await mockApi(page);
    await abrirEdicao(page);
    await page.locator('input[formcontrolname="codigoNoSistemaAcademico"]').focus();
    await page.keyboard.press('Tab');

    await expect(campo(page)).toBeFocused();
    await expect(campo(page)).toHaveValue('2876500');
    await expect(campo(page)).toHaveAccessibleDescription(DICA);
    expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
  });

  for (const [nome, largura, altura] of [
    ['320 px', 320, 700],
    ['zoom de 200% (1366 px a 200%)', 683, 384],
  ] as const) {
    test(`o formulário cabe sem rolagem horizontal em ${nome}`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
      await mockApi(page);
      await abrirEdicao(page);
      await campo(page).scrollIntoViewIfNeeded();

      const corpo = page.locator('.uni-drawer__body');
      expect(await corpo.evaluate((el) => el.scrollWidth > el.clientWidth + 1)).toBe(false);
    });
  }
});
