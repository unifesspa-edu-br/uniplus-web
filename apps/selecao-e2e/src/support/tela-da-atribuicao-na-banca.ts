import { expect, type Locator, type Page } from '@playwright/test';
import { OPCAO_DA_FERNANDA } from '../fixtures/atribuicao-na-banca';
import { numeroDaInscricao } from '../fixtures/lista-da-banca';
import { ServidorDaAtribuicao, type OpcoesDaAtribuicao } from './api-da-atribuicao-na-banca';
import { abrirPagina } from './tela-da-lista-da-banca';

export async function abrirComoPresidencia(
  page: Page,
  opcoes: OpcoesDaAtribuicao = {},
): Promise<ServidorDaAtribuicao> {
  const servidor = new ServidorDaAtribuicao(opcoes);
  await abrirPagina(page, servidor);
  await expect(page.getByRole('table')).toBeVisible();
  return servidor;
}

export function caixaDaLinha(page: Page, numero: number): Locator {
  return page.getByRole('checkbox', {
    name: new RegExp(`^Marcar o cadastro da inscrição ${numeroDaInscricao(numero)},`),
  });
}

export function marcarTodos(page: Page): Locator {
  return page.getByRole('checkbox', { name: 'Marcar todos da página' });
}

export function botaoDeAtribuir(page: Page): Locator {
  return page.getByRole('button', { name: 'Atribuir ou redistribuir', exact: true });
}

export function dialogo(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Atribuir ou redistribuir cadastros' });
}

export function campoDaPessoa(page: Page): Locator {
  return dialogo(page).getByRole('combobox', { name: /Pessoa que vai analisar/ });
}

export function campoDaJustificativa(page: Page): Locator {
  return dialogo(page).getByRole('textbox', { name: /Justificativa/ });
}

export function botaoDeConfirmar(page: Page): Locator {
  return dialogo(page).getByRole('button', { name: 'Confirmar atribuição' });
}

export async function abrirDialogo(page: Page, ...linhas: readonly number[]): Promise<void> {
  for (const numero of linhas) await caixaDaLinha(page, numero).press('Space');
  await botaoDeAtribuir(page).click();
  await expect(dialogo(page)).toBeVisible();
}

export async function preencher(page: Page, justificativa: string): Promise<void> {
  await campoDaPessoa(page).selectOption({ label: OPCAO_DA_FERNANDA });
  await campoDaJustificativa(page).fill(justificativa);
}
