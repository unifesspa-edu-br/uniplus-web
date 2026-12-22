import { expect, test, type Page } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { TODAS_AS_PERMISSOES_DA_CONFIGURACAO } from '../support/permissoes';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';
import {
  CAMINHO_DAS_TURMAS,
  IDENTIFICADOR_DA_MEDICINA,
  PRIMEIRA_TURMA,
  SEGUNDA_TURMA,
  abrirTurmas,
  anuncio,
  avisos,
  camposDaTurma,
  confirmacao,
  confirmarRemocao,
  dadosDe,
  editar,
  expectSemRolagemHorizontal,
  expectSemViolacoes,
  formulario,
  linha,
  mockApiDasTurmas,
  nova,
  preencherTurma,
  remover,
  semTurmas,
  tabAte,
  titulo,
  type Turma,
} from '../support/turmas-de-ingresso';

/**
 * Turmas de ingresso de uma oferta de curso num navegador real: da oferta às turmas, cadastro,
 * alteração, remoção, consulta sem permissão, teclado, acessibilidade e tela estreita. API mockada
 * por `page.route`; autenticação real pelo projeto `fluxo-chromium`.
 */

const SEM_MANTER_OFERTAS = TODAS_AS_PERMISSOES_DA_CONFIGURACAO.filter(
  (codigo) => codigo !== 'configuracao:ofertas-curso:manter',
);

async function cadastrar(page: Page, turma: Turma): Promise<void> {
  await nova(page).click();
  await preencherTurma(formulario(page), turma);
  await formulario(page).getByRole('button', { name: 'Cadastrar turma' }).click();
  await expect(formulario(page)).toBeHidden();
  await expect(linha(page, turma.numero)).toContainText(turma.nome);
  await expect(nova(page)).toBeFocused();
}

/** O período é uma lista nativa: a primeira tecla do rótulo a escolhe. */
async function digitarTurma(page: Page, turma: Turma): Promise<void> {
  for (const [campo, valor] of camposDaTurma(formulario(page), turma)) {
    await tabAte(page, campo);
    await page.keyboard.type(valor);
    await expect(campo).toHaveValue(valor);
  }
}

test.describe('Turmas de ingresso', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('da lista de ofertas chega-se às turmas da Medicina, e volta-se', async ({ page }) => {
    await mockApiDasTurmas(page);
    await page.goto('/ofertas-curso');
    const nome = `Turmas de ingresso da oferta de curso ${IDENTIFICADOR_DA_MEDICINA}`;
    await page.getByRole('link', { name: nome, exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`${CAMINHO_DAS_TURMAS}$`));
    await expect(titulo(page)).toBeFocused();
    const oferta = page.getByRole('region', { name: 'Oferta de curso' });
    await expect(oferta).toContainText('MEDICINA_MARABA');
    await expect(oferta).toContainText('30');
    await expect(linha(page, 1)).toContainText('15');
    await expect(linha(page, 2)).toContainText('15');

    await page.getByRole('link', { name: 'Voltar às ofertas' }).click();
    await expect(page).toHaveURL(/\/ofertas-curso$/);
  });

  test('cadastra as duas turmas de 15 vagas da Medicina', async ({ page }) => {
    const api = await abrirTurmas(page, { turmas: [] });
    await expect(semTurmas(page)).toBeVisible();

    await cadastrar(page, PRIMEIRA_TURMA);
    await cadastrar(page, SEGUNDA_TURMA);

    await expect(linha(page, 1)).toContainText('2 — semestre regular');
    await expect(linha(page, 2)).toContainText('4 — semestre regular');
    expect(api.envios.map(({ metodo }) => metodo)).toEqual(['POST', 'POST']);
    expect(api.envios[0].corpo).toEqual(dadosDe(PRIMEIRA_TURMA));
    expect(api.envios[1].corpo).toEqual(dadosDe(SEGUNDA_TURMA));
    const chaves = api.envios.map(({ chave }) => chave);
    expect(chaves).toEqual([expect.any(String), expect.any(String)]);
    expect(new Set(chaves).size).toBe(2);
  });

  test('altera a turma 1, avisa e devolve o foco ao botão da linha', async ({ page }) => {
    const api = await abrirTurmas(page);
    await editar(page, 1).click();
    const drawer = formulario(page);
    const total = drawer.getByRole('textbox', { name: 'Total de vagas' });
    await expect(total).toHaveValue('15');
    await expect(total).toHaveAccessibleDescription(/não pode passar de 30/);

    await total.fill('14');
    await drawer.getByRole('button', { name: 'Salvar turma' }).click();

    await expect(drawer).toBeHidden();
    await expect(avisos(page)).toContainText('Turma alterada');
    await expect(linha(page, 1).getByRole('cell').nth(4)).toHaveText('14');
    await expect(editar(page, 1)).toBeFocused();
    expect(api.envios).toMatchObject([{ metodo: 'PUT', corpo: { totalDeVagas: 14 } }]);
  });

  test('remove a turma 2 com confirmação e leva o foco ao título', async ({ page }) => {
    const api = await abrirTurmas(page);
    await remover(page, 2).click();
    await expect(confirmacao(page)).toContainText(
      'Deseja remover a turma 2 de 2027 (Medicina 2027 — turma 2)? Ela é apagada em definitivo, ' +
        'e o número e o nome podem ser usados de novo.',
    );
    await confirmarRemocao(page).click();

    await expect(confirmacao(page)).toBeHidden();
    await expect(anuncio(page, 'Turma 2 de 2027 removida.')).toHaveCount(1);
    await expect(linha(page, 2)).toHaveCount(0);
    await expect(linha(page, 1)).toBeVisible();
    await expect(titulo(page)).toBeFocused();
    expect(api.envios).toMatchObject([{ metodo: 'DELETE', chave: undefined }]);
  });

  test('quem não mantém ofertas consulta as turmas, sem ações nem volta à lista', async ({
    page,
  }) => {
    await mockPermissoesEfetivas(page, SEM_MANTER_OFERTAS);
    await abrirTurmas(page);

    await expect(linha(page, 1)).toBeVisible();
    await expect(linha(page, 2)).toBeVisible();
    await expect(nova(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(Editar|Remover) turma/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Voltar às ofertas' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Ações' })).toHaveCount(0);
    await expectSemViolacoes(page);
  });

  test('cadastra e remove uma turma só pelo teclado', async ({ page }) => {
    await abrirTurmas(page, { turmas: [] });
    await expect(titulo(page)).toBeFocused();
    await tabAte(page, nova(page));
    await page.keyboard.press('Enter');
    // Sem esperar o formulário abrir, o Tab seguinte ainda andaria pela página.
    await expect(formulario(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
    await digitarTurma(page, PRIMEIRA_TURMA);
    await page.keyboard.press('Enter');
    await expect(formulario(page)).toBeHidden();
    await expect(linha(page, 1)).toBeVisible();
    await expect(nova(page)).toBeFocused();

    await tabAte(page, remover(page, 1));
    await page.keyboard.press('Enter');
    await expect(confirmacao(page)).toBeVisible();
    await tabAte(page, confirmarRemocao(page));
    await page.keyboard.press('Enter');
    await expect(semTurmas(page)).toBeVisible();
    await expect(titulo(page)).toBeFocused();
  });

  test('a lista, o formulário e a confirmação não têm violação WCAG', async ({ page }) => {
    await abrirTurmas(page);
    await expect(linha(page, 1)).toBeVisible();
    await expectSemViolacoes(page);

    await editar(page, 1).click();
    await expect(formulario(page)).toBeVisible();
    await expectSemViolacoes(page);
    await formulario(page).getByRole('button', { name: 'Cancelar' }).click();

    await remover(page, 1).click();
    await expect(confirmacao(page)).toBeVisible();
    await expectSemViolacoes(page);
  });

  for (const [nome, largura, altura] of [
    ['320 px', 320, 700],
    ['zoom de 200% (1366 px a 200%)', 683, 384],
  ] as const) {
    test(`a tela e as sobreposições cabem sem rolagem horizontal em ${nome}`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
      await abrirTurmas(page);
      await expect(linha(page, 2)).toBeVisible();
      await expectSemRolagemHorizontal(page, page.getByRole('table').locator('..'));

      await editar(page, 1).click();
      const salvar = formulario(page).getByRole('button', { name: 'Salvar turma' });
      await salvar.scrollIntoViewIfNeeded();
      await expect(salvar).toBeInViewport();
      await expectSemRolagemHorizontal(page, formulario(page).locator('.uni-drawer__body'));
      await formulario(page).getByRole('button', { name: 'Cancelar' }).click();

      await remover(page, 1).click();
      await expect(confirmarRemocao(page)).toBeInViewport();
      await expectSemRolagemHorizontal(page, confirmacao(page));
    });
  }
});
