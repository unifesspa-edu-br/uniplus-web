import { expect, test, type Page } from '@playwright/test';
import { mockApiDeTiposEtapa, novoCapturado, tipoDeEtapa } from '../support/api-de-tipos-etapa';
import { problema, reter } from '../support/escritas-retidas';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/**
 * E2E funcional do cadastro de Tipo de etapa. É aqui que o CEPS declara se uma etapa daquele
 * tipo pode compor a nota final e se pode eliminar candidato — o par que o formulário do edital
 * lê para decidir quais caracteres oferecer.
 *
 * Convenção do repo: runtime-config e API mockados por `page.route`; autenticação real
 * (Keycloak) via projeto `fluxo-chromium`.
 */

const ANALISE_ID = '01960000-0000-7000-0000-0000000000e1';

const analiseDocumental = tipoDeEtapa(
  { id: ANALISE_ID, codigo: 'ANALISE_DOCUMENTAL', nome: 'Análise Documental' },
  { admitePontuacao: false },
);

const analiseComConferencia = tipoDeEtapa(analiseDocumental, {
  admitePontuacao: false,
  admiteConferencia: true,
});
const descricaoRevisadaComConferencia = {
  descricao: 'Descrição revisada',
  avaliacao: { admiteConferencia: true },
};

const apenasConferencia = {
  admitePontuacao: false,
  admiteEliminacao: false,
  admiteConferencia: true,
};
const nenhumCarater = { ...apenasConferencia, admiteConferencia: false };
const recusaSemCarater = problema(422, 'uniplus.validacao', 'Dados inválidos', [
  {
    field: 'AdmitePontuacao',
    code: 'TipoEtapa.SemCaraterAdmitido',
    message: 'O tipo de etapa deve admitir compor a nota final, eliminar candidato, ou os dois.',
  },
]);

/** A caixa de escolha do formulário, e não o texto explicativo que repete o mesmo rótulo. */
function caixaDeAdmissao(page: Page, rotulo: string) {
  return page.locator('label.checkbox').filter({ hasText: rotulo });
}

/** O formulário só grava depois de ler os tipos de conceito; o teste espera o fim dessa leitura. */
async function esperarOsTiposDeConceito(page: Page): Promise<void> {
  await expect(page.getByRole('group', { name: 'Conceitos admitidos' })).not.toHaveAttribute(
    'aria-busy',
    'true',
  );
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/tipos-etapa');
  await expect(page.getByRole('heading', { name: 'Tipo de Etapa', level: 1 })).toBeVisible();
}

async function conferirFocoVisivelDeConferencia(page: Page): Promise<void> {
  const caixa = caixaDeAdmissao(page, 'Admitir conferência').locator('input');
  await expect(caixa).toBeFocused();
  await expect(caixa).toHaveAttribute('aria-describedby', 'cfg-etapa-admite-ajuda');
  const contorno = caixaDeAdmissao(page, 'Admitir conferência').locator('.checkbox__box');
  expect(await contorno.evaluate((elemento) => getComputedStyle(elemento).boxShadow)).not.toBe(
    'none',
  );
}

async function clicarEmEditarAnalise(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: `Editar tipo de etapa ${analiseDocumental.codigo}`, exact: true })
    .click();
}

async function abrirEdicaoDeAnalise(page: Page): Promise<void> {
  await clicarEmEditarAnalise(page);
  await esperarOsTiposDeConceito(page);
}

async function salvarEdicaoEEsperarLista(page: Page): Promise<void> {
  const leitura = page.waitForResponse(
    (resposta) =>
      resposta.url().includes('/api/configuracao/tipos-etapa') &&
      resposta.request().method() === 'GET',
  );
  await page.getByRole('button', { name: 'Salvar tipo de etapa' }).click();
  await leitura;
}

async function preencherTipoSemCarater(page: Page, codigo: string, nome: string): Promise<void> {
  await page.getByRole('button', { name: 'Novo tipo de etapa' }).first().click();
  await page.locator('[formControlName="codigo"]').fill(codigo);
  await page.locator('[formControlName="nome"]').fill(nome);
  await caixaDeAdmissao(page, 'Compor a nota final').click();
  await caixaDeAdmissao(page, 'Eliminar candidato').click();
  await esperarOsTiposDeConceito(page);
}

test.describe('Tipo de etapa — CRUD', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  /** A coluna diz o que o tipo admite em prosa: dois booleanos crus não se leem de relance. */
  test('lista os tipos e descreve o que cada um admite', async ({ page }) => {
    await mockApiDeTiposEtapa(page, novoCapturado(), [analiseDocumental]);
    await abrirPagina(page);

    await expect(page.locator('table').getByText('ANALISE_DOCUMENTAL')).toBeVisible();
    await expect(page.locator('table').getByText('Só eliminar')).toBeVisible();
  });

  test('cria tipo declarando que ele não compõe a nota final', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApiDeTiposEtapa(page, capturado, []);
    await abrirPagina(page);

    await page.getByRole('button', { name: 'Novo tipo de etapa' }).first().click();
    await page.locator('[formControlName="codigo"]').fill('ANALISE_SOCIOECONOMICA');
    await page.locator('[formControlName="nome"]').fill('Análise socioeconômica');
    // O clique é no rótulo: o controle real fica invisível sob a caixa do design system. E
    // escopado à caixa, porque o texto explicativo do topo da página diz a mesma coisa.
    await caixaDeAdmissao(page, 'Compor a nota final').click();
    await esperarOsTiposDeConceito(page);
    await page.getByRole('button', { name: 'Criar tipo de etapa' }).click();

    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toMatchObject({
      codigo: 'ANALISE_SOCIOECONOMICA',
      nome: 'Análise socioeconômica',
      avaliacao: { admitePontuacao: false, admiteEliminacao: true },
    });
  });

  test('cria tipo que só admite conferência e o mostra na lista', async ({ page }) => {
    const capturado = novoCapturado();
    const lista: ReturnType<typeof tipoDeEtapa>[] = [];
    await mockApiDeTiposEtapa(page, capturado, lista);
    await abrirPagina(page);
    await preencherTipoSemCarater(page, 'CONFERENCIA', 'Conferência');
    await caixaDeAdmissao(page, 'Admitir conferência').click();
    lista.push(tipoDeEtapa({ codigo: 'CONFERENCIA', nome: 'Conferência' }, apenasConferencia));
    await page.getByRole('button', { name: 'Criar tipo de etapa' }).click();
    await expect.poll(() => capturado.posts.length).toBe(1);
    expect(capturado.posts[0]).toMatchObject({ avaliacao: apenasConferencia });
    await expect(page.locator('table').getByText('Só conferir')).toBeVisible();
    await expect(page.locator('table').getByText('CONFERENCIA')).toBeVisible();
  });

  test('alcança e marca conferência pelo teclado com foco visível', async ({ page }) => {
    await mockApiDeTiposEtapa(page, novoCapturado(), []);
    await abrirPagina(page);
    await page.getByRole('button', { name: 'Novo tipo de etapa' }).first().click();
    await esperarOsTiposDeConceito(page);
    await caixaDeAdmissao(page, 'Eliminar candidato').locator('input').focus();
    await page.keyboard.press('Tab');
    await conferirFocoVisivelDeConferencia(page);
    await page.keyboard.press('Space');
    await expect(caixaDeAdmissao(page, 'Admitir conferência').locator('input')).toBeChecked();
  });

  test('mostra a recusa da API para tipo sem nenhum caráter', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApiDeTiposEtapa(page, capturado, [], { status: 422, corpo: recusaSemCarater });
    await abrirPagina(page);
    await preencherTipoSemCarater(page, 'SEM_CARATER', 'Sem caráter');
    await page.getByRole('button', { name: 'Criar tipo de etapa' }).click();
    await expect(page.locator('#cfg-etapa-pontuacao-erro')).toContainText(
      'O tipo de etapa deve admitir compor a nota final, eliminar candidato, ou os dois.',
    );
    expect(capturado.posts[0]).toMatchObject({ avaliacao: nenhumCarater });
    await expect(page.locator('table').getByText('SEM_CARATER')).toHaveCount(0);
  });

  test('retira conferência na edição e atualiza a lista', async ({ page }) => {
    const capturado = novoCapturado();
    const lista = [analiseComConferencia];
    await mockApiDeTiposEtapa(page, capturado, lista);
    await abrirPagina(page);
    await expect(page.locator('table').getByText('Eliminar e conferir')).toBeVisible();
    await abrirEdicaoDeAnalise(page);
    await caixaDeAdmissao(page, 'Admitir conferência').click();
    lista[0] = analiseDocumental;
    await salvarEdicaoEEsperarLista(page);
    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).toMatchObject({ avaliacao: { admiteConferencia: false } });
    await expect(page.locator('table').getByText('Só eliminar')).toBeVisible();
    await expect(page.locator('table').getByText('conferir')).toHaveCount(0);
  });

  test('mantém conferência ao editar somente a descrição', async ({ page }) => {
    const capturado = novoCapturado();
    const lista = [analiseComConferencia];
    await mockApiDeTiposEtapa(page, capturado, lista);
    await abrirPagina(page);
    await abrirEdicaoDeAnalise(page);
    await page
      .locator('[formControlName="descricao"]')
      .fill(descricaoRevisadaComConferencia.descricao);
    lista[0] = { ...analiseComConferencia, descricao: descricaoRevisadaComConferencia.descricao };
    await salvarEdicaoEEsperarLista(page);
    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).toMatchObject(descricaoRevisadaComConferencia);
    await expect(page.locator('table').getByText('Eliminar e conferir')).toBeVisible();
  });

  test('o código é somente leitura na edição, e o que o tipo admite é editável', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApiDeTiposEtapa(page, capturado, [analiseDocumental]);
    await abrirPagina(page);

    await abrirEdicaoDeAnalise(page);
    const codigoInput = page.locator('[formControlName="codigo"]');
    await expect(codigoInput).toHaveAttribute('readonly', '');
    await expect(codigoInput).toHaveValue('ANALISE_DOCUMENTAL');

    await caixaDeAdmissao(page, 'Compor a nota final').click();
    await esperarOsTiposDeConceito(page);
    await page.getByRole('button', { name: 'Salvar tipo de etapa' }).click();

    await expect.poll(() => capturado.puts.length).toBe(1);
    expect(capturado.puts[0]).not.toHaveProperty('codigo');
    expect(capturado.puts[0]).toMatchObject({
      avaliacao: { admitePontuacao: true, admiteEliminacao: true },
    });
  });

  test('a gravação com os tipos de conceito ainda carregando é recusada com o aviso, e sai depois', async ({
    page,
  }) => {
    const capturado = novoCapturado();
    await mockApiDeTiposEtapa(page, capturado, [analiseDocumental]);
    const leitura = reter();
    await page.route(/\/api\/configuracao\/tipos-conceito(\?.*)?$/, async (route) => {
      await leitura.retida;
      await route.fallback();
    });
    await abrirPagina(page);

    await clicarEmEditarAnalise(page);
    await page.getByRole('button', { name: 'Salvar tipo de etapa' }).click();

    await expect(
      page.locator('ui-drawer').getByText('Aguarde os tipos de conceito carregarem.'),
    ).toBeAttached();
    expect(capturado.puts.length).toBe(0);

    leitura.liberar();
    await esperarOsTiposDeConceito(page);
    await page.getByRole('button', { name: 'Salvar tipo de etapa' }).click();
    await expect.poll(() => capturado.puts.length).toBe(1);
  });

  test('remove um tipo após confirmação', async ({ page }) => {
    const capturado = novoCapturado();
    await mockApiDeTiposEtapa(page, capturado, [analiseDocumental]);
    await abrirPagina(page);

    await page
      .getByRole('button', {
        name: `Remover tipo de etapa ${analiseDocumental.codigo}`,
        exact: true,
      })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Remover tipo de etapa' });
    await dialog.getByRole('button', { name: 'Remover', exact: true }).click();

    await expect.poll(() => capturado.deletedIds).toEqual([ANALISE_ID]);
  });

  /** Interface que transborda na horizontal é defeito: 320px é o piso do projeto. */
  test('não transborda horizontalmente a 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await mockApiDeTiposEtapa(page, novoCapturado(), [analiseDocumental]);
    await abrirPagina(page);

    const transbordo = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(transbordo).toBeLessThanOrEqual(0);
  });
});
