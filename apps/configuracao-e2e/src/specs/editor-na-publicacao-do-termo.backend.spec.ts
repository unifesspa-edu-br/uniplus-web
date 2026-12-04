import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  assertReflowContract,
  entrarComoPersona,
  GESTOR_DE_ACESSOS,
  runAxeWcagAA,
} from '@uniplus/shared-e2e';

const APP = process.env['BASE_URL'] ?? 'http://localhost:4203';
const ROTA = '/acessos/termo-de-responsabilidade';

async function medirRecorte(alvo: Locator) {
  return alvo.evaluate((elemento) => {
    const { left, right, top, bottom } = elemento.getBoundingClientRect();
    const ancestrais = [];
    for (let atual = elemento.parentElement; atual; atual = atual.parentElement) {
      const { left: x, top: y } = atual.getBoundingClientRect();
      const { overflowX, overflowY } = getComputedStyle(atual);
      const [esquerda, topo] = [x + atual.clientLeft, y + atual.clientTop];
      const { clientWidth: largura, clientHeight: altura } = atual;
      ancestrais.push({ esquerda, topo, largura, altura, overflowX, overflowY });
      if (atual.matches('form')) return { caixa: { left, right, top, bottom }, ancestrais };
    }
    throw new Error('Elemento fora do formulário');
  });
}

async function conferirRecorte(alvo: Locator): Promise<void> {
  const medidas = await medirRecorte(alvo);
  for (const ancestral of medidas.ancestrais) {
    if (ancestral.overflowX !== 'visible') {
      expect(medidas.caixa.left).toBeGreaterThanOrEqual(ancestral.esquerda);
      expect(medidas.caixa.right).toBeLessThanOrEqual(ancestral.esquerda + ancestral.largura);
    }
    if (ancestral.overflowY !== 'visible') {
      expect(medidas.caixa.top).toBeGreaterThanOrEqual(ancestral.topo);
      expect(medidas.caixa.bottom).toBeLessThanOrEqual(ancestral.topo + ancestral.altura);
    }
  }
}

async function conferirLargura(alvo: Locator): Promise<void> {
  const medidas = await alvo.evaluate((elemento) => ({
    conteudo: elemento.scrollWidth,
    disponivel: elemento.clientWidth,
  }));
  expect(medidas.conteudo).toBeLessThanOrEqual(medidas.disponivel);
}

async function conferirReflowDoFormulario(page: Page): Promise<void> {
  const editor = page.locator('ui-editor-de-texto-formatado');
  for (const alvo of [
    editor,
    editor.getByRole('toolbar', { name: 'Formatação do texto' }),
    editor.getByLabel('Texto da versão nova'),
    editor.locator('#cfg-termo-texto-contador'),
    page.getByRole('button', { name: 'Publicar versão' }),
  ])
    await conferirRecorte(alvo);
  await conferirLargura(editor);
  await conferirLargura(page.locator('form'));
}

async function areaDoFormulario(page: Page) {
  return page.locator('form').evaluate((formulario) => {
    const retangulo = formulario.getBoundingClientRect();
    return {
      x: retangulo.left + window.scrollX,
      y: retangulo.top + window.scrollY,
      width: retangulo.width,
      height: retangulo.height,
    };
  });
}

async function capturar(page: Page, tema: string, largura: number): Promise<void> {
  const saida = process.env['A11Y_SAIDA'];
  if (!saida) return;
  await page.setViewportSize({ width: largura, height: 3000 });
  const area = await areaDoFormulario(page);
  await mkdir(saida, { recursive: true });
  await page.screenshot({ path: join(saida, `editor-termo-${tema}-${largura}px.png`), clip: area });
}

async function conferirTeclado(page: Page): Promise<void> {
  const barra = page.getByRole('toolbar', { name: 'Formatação do texto' });
  const campo = page.getByLabel('Texto da versão nova');
  const primeiro = barra.locator('button[tabindex="0"]');
  await primeiro.focus();
  await expect(primeiro).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(primeiro).toBeFocused();
  expect(await primeiro.evaluate((elemento) => elemento.matches(':focus-visible'))).toBe(true);
  await page.keyboard.press('Tab');
  await expect(campo).toBeFocused();
  expect(await campo.evaluate((elemento) => elemento.matches(':focus-visible'))).toBe(true);
  await conferirAtalho(campo);
}

async function conferirAtalho(campo: Locator): Promise<void> {
  await campo.fill('destaque');
  await campo.press('Control+A');
  await campo.press('Control+B');
  await expect(campo).toHaveValue('**destaque**');
}

async function conferirPrevia(page: Page): Promise<void> {
  const campo = page.getByLabel('Texto da versão nova');
  const previa = page.getByRole('tabpanel', { name: 'Visualizar' });
  await campo.fill('# Título\n\nUm parágrafo com **destaque**.');
  await page.getByRole('tab', { name: 'Visualizar' }).click();
  await expect(previa).toBeVisible();
  await expect(previa.getByRole('heading', { name: 'Título' })).toBeVisible();
  await expect(previa.locator('strong')).toHaveText('destaque');
  await conferirRecorte(previa);
  await page.getByRole('tab', { name: 'Escrever' }).click();
}

async function conferirErro(page: Page): Promise<void> {
  const campo = page.getByLabel('Texto da versão nova');
  await page.getByRole('button', { name: 'Publicar versão' }).click();
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await expect(campo).toHaveAttribute(
    'aria-describedby',
    /cfg-termo-texto-dica.*cfg-termo-texto-erro/u,
  );
  await expect(page.locator('#cfg-termo-texto-erro')).toContainText(
    'Informe ao menos 200 caracteres.',
  );
}

async function verificarEditor(page: Page, tema: string, largura: number): Promise<void> {
  await conferirTeclado(page);
  await conferirPrevia(page);
  await conferirErro(page);
  await assertReflowContract(page);
  await conferirReflowDoFormulario(page);
  const { violations } = await runAxeWcagAA(page);
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  await capturar(page, tema, largura);
}

for (const tema of ['light', 'dark', 'contrast']) {
  for (const largura of [320, 390, 640, 1280, 1920]) {
    test(`editor acessível em ${tema}, ${largura} px`, async ({ browser }) => {
      const page = await entrarComoPersona(browser, APP, GESTOR_DE_ACESSOS, ROTA);
      await page.setViewportSize({ width: largura, height: 900 });
      await page.evaluate(
        (valor) => document.documentElement.setAttribute('data-theme', valor),
        tema,
      );
      await expect(
        page.getByRole('heading', {
          name: 'Termo de confidencialidade e responsabilidade',
          level: 1,
        }),
      ).toBeVisible();
      await verificarEditor(page, tema, largura);
      await page.context().close();
    });
  }
}
