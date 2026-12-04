import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  assertReflowContract,
  entrarComoPersona,
  garantirPerfil,
  GESTOR_DE_ACESSOS,
  runAxeWcagAA,
} from '@uniplus/shared-e2e';

const APP = process.env['BASE_URL'] ?? 'http://localhost:4203';
const LARGURAS = [320, 390, 640, 1280, 1920];
const TEMAS = ['light', 'dark', 'contrast'] as const;

async function configurarTema(page: Page, tema: (typeof TEMAS)[number]): Promise<void> {
  await page.addInitScript((valor) => {
    localStorage.setItem(
      'uniplus.a11y',
      JSON.stringify({
        theme: valor === 'contrast' ? 'auto' : valor,
        contrast: valor === 'contrast',
        fontMode: 'default',
      }),
    );
  }, tema);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', tema);
}

async function conferirCodigo(page: Page, detalhes: Locator, largura: number): Promise<void> {
  const codigo = detalhes.locator('ui-codigo-de-verificacao');
  const texto = await codigo.locator('code').textContent();
  expect(texto).toMatch(/^[a-f0-9]{64}$/iu);
  const grupos = await codigo.locator('code span').evaluateAll((elementos) =>
    elementos.map((elemento) => {
      const caixa = elemento.getBoundingClientRect();
      const intervalo = document.createRange();
      intervalo.selectNodeContents(elemento);
      const caixasDoTexto = Array.from(intervalo.getClientRects(), (retangulo) => ({
        esquerda: retangulo.left,
        direita: retangulo.right,
        topo: retangulo.top,
        base: retangulo.bottom,
      }));
      const limites = [];
      for (
        let ancestral: Element | null = elemento;
        ancestral;
        ancestral = ancestral.parentElement
      ) {
        const estilo = getComputedStyle(ancestral);
        const retangulo = ancestral.getBoundingClientRect();
        limites.push({
          esquerda: retangulo.left + ancestral.clientLeft,
          direita: retangulo.left + ancestral.clientLeft + ancestral.clientWidth,
          topo: retangulo.top + ancestral.clientTop,
          base: retangulo.top + ancestral.clientTop + ancestral.clientHeight,
          corta: estilo.overflowX !== 'visible' || estilo.overflowY !== 'visible',
          ancestral: ancestral.tagName,
        });
        if (ancestral.matches('ui-versao-do-texto')) break;
      }
      return {
        texto: elemento.textContent,
        esquerda: caixa.left,
        direita: caixa.right,
        excedeLargura: elemento.scrollWidth > elemento.clientWidth + 1,
        excedeAltura: elemento.scrollHeight > elemento.clientHeight + 1,
        caixasDoTexto,
        limites,
      };
    }),
  );
  expect(grupos.map((grupo) => grupo.texto).join('')).toBe(texto);
  for (const grupo of grupos) {
    expect(grupo.texto).toHaveLength(8);
    expect(grupo.excedeLargura).toBe(false);
    expect(grupo.excedeAltura).toBe(false);
    expect(grupo.esquerda).toBeGreaterThanOrEqual(0);
    expect(grupo.direita).toBeLessThanOrEqual(largura);
    expect(grupo.caixasDoTexto).toHaveLength(1);
    for (const caixa of grupo.caixasDoTexto) {
      expect(caixa.esquerda).toBeGreaterThanOrEqual(grupo.esquerda - 0.5);
      expect(caixa.direita).toBeLessThanOrEqual(grupo.direita + 0.5);
      expect(caixa.esquerda).toBeGreaterThanOrEqual(0);
      expect(caixa.direita).toBeLessThanOrEqual(largura);
      for (const limite of grupo.limites) {
        if (limite.corta) {
          expect(caixa.esquerda, limite.ancestral).toBeGreaterThanOrEqual(limite.esquerda - 0.5);
          expect(caixa.direita, limite.ancestral).toBeLessThanOrEqual(limite.direita + 0.5);
          expect(caixa.topo, limite.ancestral).toBeGreaterThanOrEqual(limite.topo - 0.5);
          expect(caixa.base, limite.ancestral).toBeLessThanOrEqual(limite.base + 0.5);
        }
      }
    }
  }
  await codigo.getByRole('button', { name: /Copiar código/u }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(texto);
  await expect(codigo.getByRole('status')).toHaveText('Código copiado.');
}

async function conferirDisposicao(detalhes: Locator, largura: number): Promise<void> {
  const itens = await detalhes.locator(':scope > div').evaluateAll((elementos) =>
    elementos.map((elemento) => {
      const caixa = elemento.getBoundingClientRect();
      return { topo: caixa.top, base: caixa.bottom };
    }),
  );
  expect(itens).toHaveLength(3);
  if (largura >= 1280) {
    expect(Math.abs(itens[0].topo - itens[1].topo)).toBeLessThanOrEqual(2);
    expect(Math.abs(itens[0].topo - itens[2].topo)).toBeLessThanOrEqual(2);
  } else {
    expect(itens[1].topo).toBeGreaterThanOrEqual(itens[0].base);
    expect(itens[2].topo).toBeGreaterThanOrEqual(itens[1].base);
  }
}

async function capturar(page: Page, detalhes: Locator, nome: string): Promise<void> {
  const saida = process.env['A11Y_SAIDA'];
  if (!saida) return;
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('Viewport ausente');
  await page.setViewportSize({ width: viewport.width, height: 3000 });
  await detalhes.scrollIntoViewIfNeeded();
  const area = await detalhes.boundingBox();
  if (!area) throw new Error('Dados da versão ausentes');
  await mkdir(saida, { recursive: true });
  await page.screenshot({ path: join(saida, `${nome}.png`), clip: area });
  const altura = Math.min(3000, Math.ceil(area.y + area.height) + 240);
  const clip = { x: 0, y: 0, width: viewport.width, height: altura };
  await page.screenshot({ path: join(saida, `${nome}-pagina.png`), clip });
}

async function abrirTela(browser: import('@playwright/test').Browser, tela: 'pedido' | 'termo') {
  const perfil = await garantirPerfil(
    'Consulta de dados pessoais (E2E do termo)',
    'Perfil protegido para conferir o termo de responsabilidade.',
    ['selecao:inscricoes:consultar', 'selecao:dados-pessoais:consultar'],
  );
  const rota = tela === 'pedido' ? '/acessos/pedidos/novo' : '/acessos/termo-de-responsabilidade';
  const persona = tela === 'pedido' ? 'manoel.aparicio' : GESTOR_DE_ACESSOS;
  const page = await entrarComoPersona(browser, APP, persona, rota);
  return { page, perfil };
}

async function selecionarPerfil(page: Page, tela: 'pedido' | 'termo', perfil: string) {
  if (tela === 'pedido') await page.getByLabel('Perfil de acesso').selectOption(perfil);
}

async function conferirTitulo(detalhes: Locator, largura: number) {
  if (largura !== 1280) return;
  const linhas = await detalhes
    .locator('dt')
    .last()
    .evaluate((elemento) => {
      const intervalo = document.createRange();
      intervalo.selectNodeContents(elemento);
      return intervalo.getClientRects().length;
    });
  expect(linhas).toBe(1);
}

for (const tema of TEMAS) {
  for (const largura of LARGURAS) {
    for (const tela of ['pedido', 'termo'] as const) {
      test(`${tela} ${tema} ${largura}px apresenta o código inteiro`, async ({ browser }) => {
        const { page, perfil } = await abrirTela(browser, tela);
        await page
          .context()
          .grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP });
        await page.setViewportSize({ width: largura, height: 900 });
        await configurarTema(page, tema);
        await selecionarPerfil(page, tela, perfil);
        const detalhes = page.locator('ui-versao-do-texto dl').first();
        await expect(detalhes).toBeVisible();
        await assertReflowContract(page);
        const { violations } = await runAxeWcagAA(page);
        expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
        await conferirDisposicao(detalhes, largura);
        await conferirTitulo(detalhes, largura);
        await conferirCodigo(page, detalhes, largura);
        await capturar(page, detalhes, `${tela}-${tema}-${largura}px`);
        await page.context().close();
      });
    }
  }
}
