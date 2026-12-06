// Acessibilidade dos modelos de documento com autenticação e dados reais.
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  abrirModelos,
  cadastrarModelo,
  prepararCenarioDoModelo,
} from '../support/modelos-documento-reais';

async function conferirFoco(pagina: Page, controles: readonly string[]): Promise<void> {
  const primeiro = pagina.getByRole('textbox', { name: controles[0] });
  await primeiro.focus();
  for (const nome of controles.slice(1)) {
    await pagina.keyboard.press('Tab');
    const controle = pagina.getByRole(nome === 'Tipo de documento' ? 'combobox' : 'textbox', {
      name: nome,
    });
    await expect(controle).toBeFocused();
    await conferirFocoVisivel(controle, nome);
  }
}

async function conferirFocoVisivel(
  controle: ReturnType<Page['getByRole']>,
  nome: string,
): Promise<void> {
  const visivel = await controle.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return (
      (estilo.outlineStyle !== 'none' && estilo.outlineWidth !== '0px') ||
      estilo.boxShadow !== 'none'
    );
  });
  expect(visivel, `Foco visível em ${nome}`).toBe(true);
}

const CONTROLES_DO_FORMULARIO = ['Nome do modelo', 'Descrição', 'Tipo de documento'];

const TAMANHOS = [
  { largura: 320, descricao: 'celular, 320 px' },
  { largura: 640, descricao: 'monitor de 1280 px com ampliação de 200%' },
  { largura: 1280, descricao: 'monitor, 1280 px' },
];

async function registrarTela(
  pagina: Page,
  info: TestInfo,
  nome: string,
  nomes: readonly string[],
): Promise<void> {
  for (const tamanho of TAMANHOS) await registrarTamanho(pagina, info, nome, tamanho);
  const arvore = await pagina.getByRole('main').ariaSnapshot();
  for (const nomeAcessivel of nomes) expect(arvore).toContain(nomeAcessivel);
  await info.attach(`${nome} - árvore de acessibilidade`, {
    body: arvore,
    contentType: 'text/plain',
  });
}

async function registrarTamanho(
  pagina: Page,
  info: TestInfo,
  nome: string,
  tamanho: { largura: number; descricao: string },
): Promise<void> {
  const { largura, descricao } = tamanho;
  await pagina.setViewportSize({ width: largura, height: 900 });
  await conferirReflow(pagina, nome, largura);
  const { violations } = await runAxeWcagAA(pagina);
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  await anexarCaptura(pagina, info, `${nome} - ${descricao}`);
}

async function conferirReflow(pagina: Page, nome: string, largura: number): Promise<void> {
  if (largura <= 640)
    expect(
      await horizontalOverflow(pagina),
      `${nome}: rolagem horizontal em ${largura} px`,
    ).toEqual([]);
}

async function anexarCaptura(pagina: Page, info: TestInfo, nome: string): Promise<void> {
  await info.attach(nome, {
    body: await pagina.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
}

test.describe('Acessibilidade dos modelos de documento', () => {
  const preparo = prepararCenarioDoModelo();
  test('lista, cadastro e detalhe com arquivo', async ({ browser }, info) => {
    test.setTimeout(180_000);
    const pagina = await abrirModelos(browser);
    pagina.setDefaultTimeout(20_000);
    try {
      await expect(pagina.getByRole('link', { name: 'Cadastrar modelo' })).toBeVisible();
      await registrarTela(pagina, info, 'Lista', ['Cadastrar modelo', 'Limpar filtros']);
      const tipo = pagina.getByRole('combobox', { name: 'Tipo de documento' });
      await expect(tipo).toBeEnabled();
      const situacao = pagina.getByLabel('Situação', { exact: true });
      await expect(situacao).toBeEnabled();
      await tipo.focus();
      await expect(tipo).toBeFocused();
      await tipo.press('Escape');
      await expect(pagina.getByRole('listbox')).toBeHidden();
      await situacao.focus();
      await expect(situacao).toBeFocused();
      await pagina.keyboard.press('Tab');
      await expect(pagina.getByRole('button', { name: 'Limpar filtros' })).toBeFocused();
      await pagina.getByRole('link', { name: 'Cadastrar modelo' }).click();
      await expect(pagina.getByRole('button', { name: 'Cadastrar modelo' })).toBeVisible();
      await registrarTela(pagina, info, 'Cadastro', ['Cadastrar modelo', 'Adicionar arquivo']);
      await conferirFoco(pagina, CONTROLES_DO_FORMULARIO);
      await cadastrarModelo(pagina, preparo.cenario());
      preparo.identificar(pagina);
      await expect(pagina.getByRole('button', { name: 'Salvar alterações' })).toBeVisible();
      await expect(pagina.getByRole('button', { name: 'Ativar modelo' })).toBeVisible();
      await registrarTela(pagina, info, 'Detalhe com arquivo', [
        'Salvar alterações',
        'Ativar modelo',
        'Abrir arquivo PDF',
      ]);
      await conferirFoco(pagina, CONTROLES_DO_FORMULARIO);
    } finally {
      await pagina.context().close();
    }
  });
});
