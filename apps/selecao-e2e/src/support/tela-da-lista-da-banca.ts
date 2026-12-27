import { expect, type Locator, type Page } from '@playwright/test';
import { BANCA, URL_DA_LISTA, numeroDaInscricao } from '../fixtures/lista-da-banca';
import { ServidorDaListaDaBanca, type OpcoesDaBanca } from './api-da-lista-da-banca';
import { tabularAte } from './cenario-das-regras-de-comprovacao';

export async function abrirPagina(page: Page, servidor: ServidorDaListaDaBanca): Promise<void> {
  await servidor.instalar(page);
  await page.goto(URL_DA_LISTA);
  await expect(page.getByRole('heading', { level: 1, name: BANCA.nome })).toBeVisible();
}

export async function abrirListaDaBanca(
  page: Page,
  opcoes: OpcoesDaBanca = {},
): Promise<ServidorDaListaDaBanca> {
  const servidor = new ServidorDaListaDaBanca(opcoes);
  await abrirPagina(page, servidor);
  return servidor;
}

/** A linha da tabela, contada a partir de 1, sem o cabeçalho. */
export function linha(page: Page, numero: number): Locator {
  return page.getByRole('row').nth(numero);
}

/** Pelo número da inscrição: vale também na tela estreita, em que o cabeçalho não é linha. */
export function linhaDaInscricao(page: Page, numero: number): Locator {
  return page.getByRole('row', { name: new RegExp(numeroDaInscricao(numero)) });
}

export function celula(page: Page, numeroDaLinha: number, coluna: number): Locator {
  return linha(page, numeroDaLinha).getByRole('cell').nth(coluna);
}

export function botaoDeAssumir(page: Page, numeroDaLinha = 1): Locator {
  return page.getByRole('button', {
    name: new RegExp(`^Assumir o cadastro da inscrição ${numeroDaInscricao(numeroDaLinha)},`),
  });
}

export function filtro(
  page: Page,
  nome: 'Situação' | 'Modalidade' | 'Chamada' | 'Cadastros',
): Locator {
  return page.getByRole('combobox', { name: nome, exact: true });
}

export function campoDaBusca(page: Page): Locator {
  return page.getByRole('searchbox', { name: 'Nome ou número da inscrição' });
}

export async function buscar(page: Page, termo: string): Promise<void> {
  await campoDaBusca(page).fill(termo);
  await campoDaBusca(page).press('Enter');
}

export function mensagensDaRecusa(area: Page | Locator): Locator {
  return area.locator('ui-recusa-do-campo p > span:first-child');
}

export function codigosDaRecusa(area: Page | Locator): Locator {
  return area.locator('ui-recusa-do-campo code');
}

export function aviso(page: Page, texto: string | RegExp): Locator {
  return page.locator('ui-alert').filter({ hasText: texto });
}

export async function teclarEm(page: Page, destino: Locator, tecla = 'Enter'): Promise<void> {
  await tabularAte(page, destino);
  await expect(destino).toBeFocused();
  await page.keyboard.press(tecla);
}

export function temIndicacaoDeFoco(destino: Locator): Promise<boolean> {
  return destino.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return estilo.outlineStyle !== 'none' || estilo.boxShadow !== 'none';
  });
}
