import {
  expect,
  test,
  type Browser,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import {
  assertDocumentoSemRolagemVertical,
  assertOrdemDeFocoSegueOLeiaute,
  assertReflowContract,
  elementosCobertos,
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  runAxeWcagAA,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { cenarioDaProjecao, type CenarioDaProjecao } from '../fixtures/cenario-da-projecao';
import { conferirEspacamento } from '../fixtures/inscricoes-acessibilidade';
import { conferirCoberturaDosControles } from '../fixtures/cobertura-dos-controles';
import { anexarExcessoDoCartao, anexarGeometriaDaLista } from '../fixtures/geometria-da-lista';
import { instalarInscricoesFicticias } from '../fixtures/inscricoes-ficticias-paginacao';
import {
  capturar,
  conferirEstadoDaLista,
  instalarEstadoDaLista,
} from '../fixtures/inscricoes-acessibilidade-estados';
import { instalarPreferencia, temaDoProject } from '../support/tema';
import { medirCobertura } from '../fixtures/tempo-da-cobertura';

const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const PERSONA = 'marlene.martins';
const PERMISSOES = [
  'selecao:inscricoes:consultar',
  'selecao:dados-publicos:consultar',
  'selecao:dados-pessoais:consultar',
  'selecao:dados-identificadores:consultar',
];
const rota = (id: string): string => `/acompanhamento/processos/${id}?aba=inscricoes`;
const primeiroLink = (page: Page): Locator => page.getByRole('row').getByRole('link').first();
const regiao = (page: Page): Locator => page.getByRole('region', { name: 'Lista de inscrições' });
const paginacao = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'Paginação das inscrições' });

async function abrirLista(browser: Browser, info: TestInfo, id: string): Promise<Page> {
  const page = await entrarComoPersona(browser, APP, PERSONA, rota(id));
  const viewport = info.project.use.viewport;
  if (!viewport) throw new Error('A largura do projeto não foi informada.');
  await page.setViewportSize(viewport);
  await instalarPreferencia(page, temaDoProject(info.project.name));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Inscrições enviadas' })).toBeVisible();
  await expect(primeiroLink(page)).toBeVisible();
  return page;
}

async function tabularAte(page: Page, destino: Locator): Promise<void> {
  for (let passo = 0; passo < 100; passo++) {
    await page.keyboard.press('Tab');
    if (await destino.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  throw new Error('O Tab não alcançou o elemento esperado.');
}

async function percorrerTabela(page: Page): Promise<void> {
  const tabela = regiao(page);
  await tabularAte(page, tabela);
  await expect(tabela).toBeFocused();
  const excesso = await tabela.evaluate((el) => el.scrollWidth - el.clientWidth);
  if (excesso <= 1) return;
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => tabela.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
}

async function abrirEVoltar(page: Page, id: string): Promise<void> {
  const link = primeiroLink(page);
  await tabularAte(page, link);
  await expect(link).toHaveAccessibleName(/Abrir inscrição/);
  const destino = await link.getAttribute('href');
  expect(destino).toContain(`/processo-seletivo/${id}/inscricoes/`);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${APP}${destino}`);
  const voltar = page.getByRole('link', { name: 'Voltar às inscrições' });
  await tabularAte(page, voltar);
  await expect(voltar).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${APP}${rota(id)}`);
  await expect(page.getByRole('tab', { name: 'Inscrições', selected: true })).toBeVisible();
}
type Cor = [number, number, number, number];
function corCalculada(valor: string): Cor {
  const canais = valor
    .slice(valor.indexOf('(') + 1, valor.indexOf(')'))
    .split(',')
    .map(Number);
  expect(canais.length).toBeGreaterThanOrEqual(3);
  return [canais[0], canais[1], canais[2], canais[3] ?? 1];
}
function compor(frente: Cor, fundo: Cor): Cor {
  const alfa = frente[3] + fundo[3] * (1 - frente[3]);
  return [0, 1, 2]
    .map((i) => (frente[i] * frente[3] + fundo[i] * fundo[3] * (1 - frente[3])) / alfa)
    .concat(alfa) as Cor;
}
async function medidaDoContorno(alvo: Locator) {
  return alvo.evaluate((el) => {
    const estilo = getComputedStyle(el);
    const fundos: string[] = [];
    for (let atual = el.parentElement; atual; atual = atual.parentElement)
      fundos.push(getComputedStyle(atual).backgroundColor);
    return {
      largura: parseFloat(estilo.outlineWidth),
      estilo: estilo.outlineStyle,
      cor: estilo.outlineColor,
      fundos,
      aparencia: [estilo.outline, estilo.boxShadow, estilo.backgroundColor],
    };
  });
}
function luminancia(cor: Cor): number {
  const linear = cor.slice(0, 3).map((canal) => {
    const valor = canal / 255;
    return valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
async function conferirContorno(alvo: Locator): Promise<void> {
  const medida = await medidaDoContorno(alvo);
  await alvo.evaluate((el: HTMLElement) => el.blur());
  const semFoco = await medidaDoContorno(alvo);
  await alvo.focus();
  expect(medida.aparencia).not.toEqual(semFoco.aparencia);
  expect(medida.estilo).not.toBe('none');
  expect(medida.largura).toBeGreaterThanOrEqual(2);
  const fundo = medida.fundos
    .reverse()
    .reduce((base, cor) => compor(corCalculada(cor), base), [255, 255, 255, 1] as Cor);
  const contorno = compor(corCalculada(medida.cor), fundo);
  const cores = [luminancia(contorno), luminancia(fundo)].sort((a, b) => b - a);
  expect((cores[0] + 0.05) / (cores[1] + 0.05)).toBeGreaterThanOrEqual(3);
}

async function conferirFocoDosControles(page: Page): Promise<void> {
  const controles = page
    .locator('sel-inscricoes-do-processo')
    .locator('a[href], button, select, [tabindex="0"]');
  for (const controle of await controles.all()) {
    await tabularAte(page, controle);
    await expect(controle).toBeFocused();
    await conferirContorno(controle);
    expect(await medirCobertura('foco', () => elementosCobertos(page, 'main', true))).toEqual([]);
  }
}

async function operarPaginacao(page: Page): Promise<void> {
  const nav = paginacao(page);
  const anterior = nav.getByRole('button', { name: 'Anterior' });
  const seletor = nav.getByLabel('Itens por página');
  const proximo = nav.getByRole('button', { name: 'Próximo' });
  await tabularAte(page, anterior);
  await escolherQuantidade(page, seletor);
  await expect(proximo).toBeEnabled();
  await expect(proximo).not.toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Tab');
  await expect(proximo).toBeFocused();
  await mudarPagina(page, proximo, anterior, 2);
  await mudarPagina(page, anterior, proximo, 10);
}

async function escolherQuantidade(page: Page, seletor: Locator): Promise<void> {
  await page.keyboard.press('Tab');
  await expect(seletor).toBeFocused();
  await page.keyboard.press('End');
  await expect(seletor).toHaveValue('100');
  await conferirLinhas(page, 12, '2027-000001');
  await page.keyboard.press('Home');
  await expect(seletor).toHaveValue('10');
  await conferirLinhas(page, 10, '2027-000001');
  await expect(seletor).toBeFocused();
  await conferirContorno(seletor);
}

async function conferirLinhas(page: Page, quantidade: number, numero: string): Promise<void> {
  const linhas = regiao(page).locator('tbody tr');
  await expect(linhas).toHaveCount(quantidade);
  await expect(linhas.first()).toContainText(numero);
}

async function mudarPagina(
  page: Page,
  botao: Locator,
  retorno: Locator,
  quantidade: number,
): Promise<void> {
  await expect(botao).not.toHaveAttribute('aria-disabled', 'true');
  const linkAnterior = await primeiroLink(page).getAttribute('href');
  await expect(botao).toBeFocused();
  await conferirContorno(botao);
  await page.keyboard.press(quantidade === 2 ? 'Enter' : 'Space');
  await expect(primeiroLink(page)).not.toHaveAttribute('href', linkAnterior ?? '');
  await conferirLinhas(page, quantidade, quantidade === 2 ? '2027-000011' : '2027-000001');
  await conferirDepoisDaPagina(page, botao, retorno);
}

async function conferirDepoisDaPagina(page: Page, botao: Locator, retorno: Locator): Promise<void> {
  await expect(botao).toBeFocused();
  await conferirContorno(botao);
  expect(
    await medirCobertura('mudança de página', () =>
      elementosCobertos(page, 'sel-inscricoes-do-processo'),
    ),
  ).toEqual([]);
  await alcancarRetorno(page, retorno);
}

async function alcancarRetorno(page: Page, retorno: Locator): Promise<void> {
  await tabularAte(page, retorno);
  await expect(retorno).toBeFocused();
  await conferirContorno(retorno);
}

async function conferirControles(page: Page): Promise<void> {
  await primeiroLink(page).scrollIntoViewIfNeeded();
  await expect(primeiroLink(page)).toBeVisible();
  expect(
    await medirCobertura('lista', () => elementosCobertos(page, 'sel-inscricoes-do-processo')),
  ).toEqual([]);
  await paginacao(page).scrollIntoViewIfNeeded();
  await expect(paginacao(page)).toBeVisible();
  expect(
    await medirCobertura('paginação', () => elementosCobertos(page, 'sel-inscricoes-do-processo')),
  ).toEqual([]);
  await conferirCoberturaDosControles(page);
}

async function conferirRegiao(page: Page): Promise<void> {
  await expect(regiao(page)).toHaveAttribute('tabindex', '0');
  await expect(regiao(page)).toBeVisible();
  await expect(paginacao(page)).toBeVisible();
  await assertReflowContract(page);
  await assertDocumentoSemRolagemVertical(page);
}

if (process.env['E2E_BACKEND_REAL'] === '1')
  test.describe('Acessibilidade das inscrições, matriz DS @ds', () => {
    let cenario: CenarioDaProjecao;
    test.beforeAll(async () => {
      test.info().setTimeout(300_000);
      cenario = await cenarioDaProjecao();
      const perfil = await garantirPerfil(
        'E2E acessibilidade da lista de inscrições',
        'Consulta acessível das inscrições.',
        PERMISSOES,
      );
      await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
    });
    for (const estado of ['vazia', 'erro'] as const) {
      test(`o estado ${estado} da lista é acessível`, async ({ browser }, info) => {
        const page = await abrirLista(browser, info, cenario.processoId);
        await instalarEstadoDaLista(page, cenario.processoId, estado);
        await conferirEstadoDaLista(page, estado);
        await expect(page.locator('sel-inscricoes-do-processo')).toBeVisible();
        await page.context().close();
      });
    }
    test('o teclado percorre a lista, abre a inscrição e retorna à aba', async ({
      browser,
    }, info) => {
      const page = await abrirLista(browser, info, cenario.processoId);
      await percorrerTabela(page);
      await abrirEVoltar(page, cenario.processoId);
      await expect(regiao(page)).toBeVisible();
      await capturar(page, info, 'teclado');
      await page.context().close();
    });
    test('a paginação segue a ordem de foco e funciona pelo teclado', async ({ browser }, info) => {
      const page = await abrirLista(browser, info, cenario.processoId);
      await instalarInscricoesFicticias(page, cenario.processoId);
      await expect(regiao(page).locator('tbody tr')).toHaveCount(12);
      await conferirLinhas(page, 12, '2027-000001');
      await assertOrdemDeFocoSegueOLeiaute(page.locator('sel-inscricoes-do-processo'), page);
      await operarPaginacao(page);
      await capturar(page, info, 'paginacao');
      await page.context().close();
    });
    test('o foco tem contorno contrastante e não está coberto', async ({ browser }, info) => {
      const page = await abrirLista(browser, info, cenario.processoId);
      await instalarInscricoesFicticias(page, cenario.processoId);
      await conferirLinhas(page, 12, '2027-000001');
      await operarPaginacao(page);
      await conferirFocoDosControles(page);
      await expect(paginacao(page).getByRole('button', { name: 'Próximo' })).toBeFocused();
      await capturar(page, info, 'foco');
      await page.context().close();
    });
    test('a lista atende às regras de contraste e WCAG 2.1 AA do axe', async ({
      browser,
    }, info) => {
      const page = await abrirLista(browser, info, cenario.processoId);
      await capturar(page, info, 'contraste');
      const resultado = await runAxeWcagAA(page);
      expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
      await page.context().close();
    });
    test('em 320 px a lista mantém texto e controles sem cobertura', async ({ browser }, info) => {
      const page = await abrirLista(browser, info, cenario.processoId);
      await page.setViewportSize({ width: 320, height: 720 });
      await anexarGeometriaDaLista(page, info);
      await anexarExcessoDoCartao(page, info);
      await capturar(page, info, 'reflow');
      await conferirRegiao(page);
      await conferirEspacamento(page);
      await conferirControles(page);
      await expect(primeiroLink(page)).toBeVisible();
      await page.context().close();
    });
    test('a paginação não fica coberta em 320 px', async ({ browser }, info) => {
      const page = await abrirLista(browser, info, cenario.processoId);
      await page.setViewportSize({ width: 320, height: 720 });
      await instalarInscricoesFicticias(page, cenario.processoId);
      await conferirLinhas(page, 12, '2027-000001');
      await anexarExcessoDoCartao(page, info);
      await operarPaginacao(page);
      await conferirControles(page);
      await expect(paginacao(page)).toBeVisible();
      await capturar(page, info, 'paginacao-320');
      await page.context().close();
    });
  });
