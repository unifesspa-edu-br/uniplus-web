import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  OPERADOR_DO_ROTEIRO,
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  horizontalOverflow,
  runAxeWcagAA,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';

const APP = process.env['BASE_URL'] ?? 'http://localhost:4203';

/** Lista fictícia nova a cada execução: o código de uma lista não se reutiliza. */
const SUFIXO = randomUUID().slice(0, 8);
const NOME = `Conferência de teste ${SUFIXO}`;
const CODIGO = `CONFERENCIA_DE_TESTE_${SUFIXO.toUpperCase()}`;

const UMA_LISTA = /\/admin\/listas-de-conferencia\/[0-9a-f-]{36}$/;

async function acionar(pagina: Page, controle: Locator): Promise<void> {
  await controle.focus();
  await pagina.keyboard.press('Enter');
}

async function semRolagemHorizontal(pagina: Page): Promise<void> {
  await pagina.setViewportSize({ width: 320, height: 800 });
  expect(await horizontalOverflow(pagina)).toEqual([]);
}

async function semViolacoes(pagina: Page): Promise<void> {
  const { violations } = await runAxeWcagAA(pagina);
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

const textos = (pagina: Page) => pagina.locator('textarea[formcontrolname="texto"]');

/** Acrescenta um item pelo teclado: o foco vai ao texto do item novo. */
async function incluirItem(pagina: Page, texto: string): Promise<void> {
  await acionar(pagina, pagina.getByRole('button', { name: 'Adicionar item' }));
  await expect(textos(pagina).last()).toBeFocused();
  await pagina.keyboard.type(texto);
}

test.describe('Listas de conferência na API real', () => {
  test.describe.configure({ mode: 'serial' });
  let pagina: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    const perfil = await garantirPerfil(
      'Cadastro das listas de conferência (E2E)',
      'Mantém o cadastro das listas de conferência.',
      ['configuracao:listas-de-conferencia:consultar', 'configuracao:listas-de-conferencia:manter'],
    );
    await garantirConcessao(OPERADOR_DO_ROTEIRO, perfil, await unidadeDoCertame());
    pagina = await entrarComoPersona(browser, APP, OPERADOR_DO_ROTEIRO, '/listas-de-conferencia');
  });

  test.afterAll(async () => {
    await pagina?.context().close();
  });

  test('cria a lista pelo teclado', async () => {
    await acionar(pagina, pagina.getByRole('link', { name: 'Nova lista' }));
    await pagina.locator('input[formcontrolname="nome"]').fill(NOME);
    await expect(pagina.locator('input[formcontrolname="codigo"]')).toHaveValue(CODIGO);
    await incluirItem(pagina, 'Primeiro ponto a conferir');
    await incluirItem(pagina, 'Segundo ponto a conferir');
    await acionar(pagina, pagina.getByRole('button', { name: 'Criar lista' }));

    await expect(pagina).toHaveURL(/\/listas-de-conferencia\/[0-9a-f-]{36}$/);
    await expect(pagina.getByRole('heading', { level: 1, name: NOME })).toBeVisible();
    await expect(textos(pagina)).toHaveCount(2);
  });

  test('reordena pelo teclado e a ordem gravada volta da API', async () => {
    await acionar(pagina, pagina.getByRole('button', { name: 'Mover para depois: item 1' }));
    await expect(pagina.getByRole('button', { name: 'Mover para antes: item 2' })).toBeFocused();
    const gravacao = pagina.waitForResponse((r) => r.request().method() === 'PUT');
    const releitura = pagina.waitForResponse(
      (r) => r.request().method() === 'GET' && UMA_LISTA.test(r.url()),
    );
    await acionar(pagina, pagina.getByRole('button', { name: 'Salvar lista' }));
    expect((await gravacao).status()).toBe(204);
    const { itens } = (await (await releitura).json()) as { itens: { texto: string }[] };
    expect(itens.map((item) => item.texto)).toEqual([
      'Segundo ponto a conferir',
      'Primeiro ponto a conferir',
    ]);

    await expect(textos(pagina).first()).toHaveValue('Segundo ponto a conferir');
    await semViolacoes(pagina);
    await semRolagemHorizontal(pagina);
  });

  test('o código e a chave repetidos são recusados juntos, cada um no seu campo', async () => {
    await pagina.setViewportSize({ width: 1280, height: 900 });
    await pagina.getByRole('link', { name: 'Voltar à lista' }).click();
    await pagina.getByRole('link', { name: 'Nova lista' }).click();
    await pagina.locator('input[formcontrolname="nome"]').fill(NOME);
    await incluirItem(pagina, 'Ponto repetido');
    await incluirItem(pagina, 'Outro ponto');
    const chaves = pagina.locator('input[formcontrolname="chave"]');
    await chaves.last().fill(await chaves.first().inputValue());
    await acionar(pagina, pagina.getByRole('button', { name: 'Criar lista' }));

    const codigo = pagina.locator('input[formcontrolname="codigo"]');
    await expect(codigo).toHaveAttribute('aria-invalid', 'true');
    await expect(codigo).toBeFocused();
    await expect(chaves.last()).toHaveAttribute('aria-invalid', 'true');
    await expect(pagina.getByRole('link', { name: /Entenda a recusa/ })).toHaveCount(2);
  });

  test('desativa e reativa na listagem', async () => {
    await pagina.getByRole('link', { name: 'Voltar à lista' }).click();
    const linha = pagina.getByRole('row').filter({ hasText: CODIGO });
    await acionar(pagina, linha.getByRole('button', { name: `Desativar a lista ${CODIGO}` }));
    await pagina.getByRole('dialog').getByRole('button', { name: 'Desativar' }).click();
    await expect(linha).toContainText('Desativada');

    await acionar(pagina, linha.getByRole('button', { name: `Reativar a lista ${CODIGO}` }));
    await pagina.getByRole('dialog').getByRole('button', { name: 'Reativar' }).click();
    await expect(linha).toContainText('Ativa');
    await semViolacoes(pagina);
    await semRolagemHorizontal(pagina);
  });
});
