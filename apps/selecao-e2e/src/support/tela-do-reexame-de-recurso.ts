import { expect, type Locator, type Page } from '@playwright/test';
import { URL_DA_ANALISE } from '../fixtures/parecer-dos-documentos';
import {
  IDENTIDADE_REENVIADA,
  INSCRICAO,
  NOME,
  URL_DO_REEXAME,
} from '../fixtures/reexame-de-recurso';
import { ServidorDoReexame, type OpcoesDoReexame } from './api-do-reexame-de-recurso';
import { documento } from './tela-do-parecer-dos-documentos';

export const REEXAME_CONCLUIDO = 'O reexame desta banca está concluído.';
export const CONCLUSAO_REGISTRADA = 'Conclusão registrada.';

export async function abrirListaComReexame(
  page: Page,
  opcoes: OpcoesDoReexame = {},
): Promise<ServidorDoReexame> {
  const servidor = new ServidorDoReexame(opcoes);
  await servidor.instalar(page);
  await page.goto(URL_DA_ANALISE);
  await expect(page.getByRole('table', { name: 'Cadastros da banca' })).toBeVisible();
  await expect(tabelaDosReexames(page)).toBeVisible();
  return servidor;
}

export async function abrirPaginaDoReexame(
  page: Page,
  opcoes: OpcoesDoReexame = {},
): Promise<ServidorDoReexame> {
  const servidor = new ServidorDoReexame(opcoes);
  await servidor.instalar(page);
  await page.goto(URL_DO_REEXAME);
  await expect(page.getByRole('heading', { level: 1, name: 'Reexame de recurso' })).toBeVisible();
  return servidor;
}

export async function esperarDocumentos(page: Page): Promise<void> {
  await expect(documento(page, IDENTIDADE_REENVIADA)).toBeVisible();
}

export function tituloDosReexames(page: Page): Locator {
  return page.getByRole('heading', { level: 2, name: 'Reexame de recurso' });
}

export function tabelaDosReexames(page: Page): Locator {
  return page.getByRole('table', { name: 'Reexames de recurso' });
}

export function linkDoReexame(page: Page): Locator {
  const name = `Abrir o reexame da inscrição ${INSCRICAO}, ${NOME}`;
  return page.getByRole('link', { name, exact: true });
}

export function botaoDeConcluir(page: Page): Locator {
  return page.getByRole('button', { name: 'Concluir reexame' });
}

export function avisoDeRegistro(page: Page): Locator {
  return page.locator('ui-alert').getByText(CONCLUSAO_REGISTRADA);
}
