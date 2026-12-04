import { expect, test, type Page, type Locator } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { abrirDemonstracao } from '../support/demonstracao-do-texto';
import { capturarEmFatias } from '../support/capturas-em-fatias';
import { simularServicos } from '../support/servicos-simulados-sem-login';
import {
  instalarPreferencia,
  preferenciaDoProjeto,
  conferirPreferenciaAplicada,
} from '../support/preferencia-de-acessibilidade';
import { termosInstitucionais } from '../support/termos-institucionais';

for (const termo of termosInstitucionais) {
  for (const largura of [320, 390, 1280, 1920]) {
    test(`${termo.nome} em ${largura}px`, async ({ page }, info) => {
      await page.setViewportSize({ width: largura, height: 720 });
      await abrirDemonstracao(page, termo.texto);
      expect((await runAxeWcagAA(page)).violations).toEqual([]);
      await assertReflowContract(page);
      await conferirMarcadores(page);
      await capturarEmFatias(page, info, termo.nome.replaceAll(/[^a-z0-9]+/g, '-'), largura);
      await conferirIconesImpressos(page);
    });
  }
}

for (const termo of termosInstitucionais) {
  for (const largura of [320, 390]) {
    test(`${termo.nome}: rótulos acessíveis em ${largura}px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 720 });
      await abrirDemonstracao(page, termo.texto);
      await conferirTabela(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        largura,
      );
    });
  }
}

test('exibe o exemplo quando o arquivo não está disponível', async ({ page }) => {
  await simularServicos(page);
  await page.route('**/assets/demonstracao/texto-formatado.md', (rota) =>
    rota.fulfill({ status: 404 }),
  );
  await page.goto('/demonstracao/texto-formatado');
  await expect(page.getByRole('heading', { name: 'Guia de exemplo' })).toBeVisible();
  for (const lista of await page.locator('ui-texto-formatado ul, ui-texto-formatado ol').all()) {
    expect(await lista.evaluate((el) => getComputedStyle(el).listStyleType)).not.toBe('none');
  }
  await expect(page.locator('ui-texto-formatado ul')).toHaveCount(1);
  await expect(page.locator('ui-texto-formatado ol')).toHaveCount(1);
});

const termoMaisLongo = termosInstitucionais.reduce((maior, termo) =>
  termo.texto.length > maior.texto.length ? termo : maior,
);
for (const tema of ['light', 'dark', 'contrast'] as const) {
  for (const dimensao of [
    { nome: '390px', largura: 390, altura: 720 },
    { nome: '1280px', largura: 1280, altura: 720 },
  ]) {
    test(`termo mais longo: ${tema} em ${dimensao.nome}`, async ({ page }, info) => {
      const preferencia = { ...preferenciaDoProjeto(info.project.name), tema };
      await page.setViewportSize({ width: dimensao.largura, height: dimensao.altura });
      await instalarPreferencia(page, preferencia);
      await abrirDemonstracao(page, termoMaisLongo.texto);
      await conferirPreferenciaAplicada(page, preferencia);
      expect((await runAxeWcagAA(page)).violations).toEqual([]);
      await assertReflowContract(page);
      const alvo = page.locator('ui-texto-formatado a[href]').first();
      await alvo.focus();
      await expect(alvo).toBeFocused();
      expect(await alvo.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
    });
  }
}

test('termo mais longo: reflow em 640 px, equivalente ao zoom de 200%', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await abrirDemonstracao(page, termoMaisLongo.texto);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await assertReflowContract(page);
  await conferirFoco(page);
});

test('termo mais longo: texto ampliado a 200%', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await abrirDemonstracao(page, termoMaisLongo.texto);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await assertReflowContract(page);
  for (const seletor of ['.portal-scroll', '.texto-formatado']) {
    const tamanho = await page.locator(seletor).evaluate((el) => [el.scrollWidth, el.clientWidth]);
    expect(tamanho[0]).toBeLessThanOrEqual(tamanho[1]);
  }
  await conferirFoco(page);
});

async function conferirFoco(page: Page) {
  const alvo = page.locator('ui-texto-formatado a[href]').first();
  await alvo.focus();
  await expect(alvo).toBeFocused();
  expect(await alvo.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
}

async function conferirMarcadores(page: Page) {
  for (const lista of await page.locator('ui-texto-formatado ul, ui-texto-formatado ol').all()) {
    expect(await lista.evaluate((el) => getComputedStyle(el).listStyleType)).not.toBe('none');
  }
}

async function conferirIconesImpressos(page: Page) {
  await page.emulateMedia({ media: 'print' });
  const icones = page.locator('ui-texto-formatado .destaque svg');
  await expect(icones).toHaveCount(4);
  for (const icone of await icones.all()) {
    const medida = await icone.evaluate((el) => ({
      caixa: el.getBoundingClientRect().toJSON(),
      mascara: getComputedStyle(el).maskImage,
    }));
    expect(medida.caixa.width * medida.caixa.height).toBeGreaterThan(0);
    expect(medida.mascara).toBe('none');
  }
}

async function conferirTabela(page: Page): Promise<void> {
  const regiao = page.locator('ui-texto-formatado .texto-formatado__tabela').last();
  const tabela = regiao.locator('table');
  await expect(regiao).toHaveAttribute('tabindex', '0');
  await regiao.focus();
  await expect(regiao).toBeFocused();
  await expect(tabela.locator('thead')).toBeVisible();
  await expect(tabela.locator('thead th[scope="col"]')).toHaveCount(2);
  await expect(tabela.getByRole('cell', { name: 'Exemplo' })).toHaveCount(1);
  await expect(tabela.getByRole('cell', { name: 'Conteúdo' })).toHaveCount(1);
  await conferirEstilosDaTabela(tabela);
  expect(await regiao.evaluate((el) => getComputedStyle(el).overflowX)).toBe('auto');
}

async function conferirEstilosDaTabela(tabela: Locator): Promise<void> {
  expect(await tabela.evaluate((el) => getComputedStyle(el).display)).toBe('table');
  const celula = tabela.locator('td').first();
  expect(await celula.evaluate((el) => getComputedStyle(el).display)).toBe('table-cell');
}
