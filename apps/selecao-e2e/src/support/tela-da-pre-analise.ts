import { expect, type Locator, type Page } from '@playwright/test';
import { ITENS_DA_LISTA, URL_DA_LISTA, URL_DA_TATIANA } from '../fixtures/pre-analise-da-banca';
import { ServidorDaPreAnalise, type OpcoesDaPreAnalise } from './api-da-pre-analise';

export async function abrirLista(page: Page, opcoes: OpcoesDaPreAnalise = {}) {
  const servidor = new ServidorDaPreAnalise(opcoes);
  await servidor.instalar(page);
  await page.goto(URL_DA_LISTA);
  await expect(page.getByRole('heading', { level: 1, name: /Pré-análise/ })).toBeVisible();
  return servidor;
}

export async function abrirCadastro(
  page: Page,
  servidor = new ServidorDaPreAnalise(),
): Promise<ServidorDaPreAnalise> {
  await servidor.instalar(page);
  await page.goto(URL_DA_TATIANA);
  await esperarCadastro(page);
  return servidor;
}

export async function esperarCadastro(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 2, name: 'Dados declarados' })).toBeVisible();
}

export function botaoDeReenvio(page: Page, ponto = 'Contracheque'): Locator {
  return page.getByRole('button', { name: `Pedir reenvio: ${ponto}`, exact: true });
}

export function dialogoDoReenvio(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Pedir reenvio' });
}

export function campoDaExplicacao(page: Page): Locator {
  return dialogoDoReenvio(page).getByRole('textbox', {
    name: /O que a pessoa candidata precisa corrigir/,
  });
}

export async function pedirReenvio(page: Page, ponto: string, explicacao: string): Promise<void> {
  await botaoDeReenvio(page, ponto).click();
  await campoDaExplicacao(page).fill(explicacao);
  await dialogoDoReenvio(page).getByRole('button', { name: 'Registrar pedido' }).click();
  await expect(dialogoDoReenvio(page)).toBeHidden();
}

export function item(page: Page, texto: string): Locator {
  return page.getByRole('group', { name: texto });
}

export async function marcar(page: Page, texto: string, resposta: string): Promise<void> {
  await item(page, texto).getByText(resposta, { exact: true }).click();
}

export async function marcarTudo(page: Page): Promise<void> {
  for (const { texto } of ITENS_DA_LISTA) await marcar(page, texto, 'Atendido');
}

export function botaoDeConcluir(page: Page): Locator {
  return page.getByRole('button', { name: 'Concluir pré-análise' });
}

export function confirmacaoDaConclusao(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Concluir a pré-análise?' });
}

export async function concluir(page: Page): Promise<void> {
  await botaoDeConcluir(page).click();
  await confirmacaoDaConclusao(page).getByRole('button', { name: 'Concluir' }).click();
}

export async function voltarALista(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Voltar aos cadastros da banca' }).click();
  await expect(page.getByRole('table')).toBeVisible();
}

export async function abrirPelaLista(page: Page, linha = 1): Promise<void> {
  await page
    .getByRole('link', { name: new RegExp(`^Abrir o cadastro da linha ${linha},`) })
    .click();
  await esperarCadastro(page);
}
