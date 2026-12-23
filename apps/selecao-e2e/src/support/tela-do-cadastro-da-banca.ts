import { expect, type Locator, type Page } from '@playwright/test';
import { URL_DO_CADASTRO } from '../fixtures/cadastro-da-banca';
import {
  ENDERECO_DOS_ARQUIVOS,
  ServidorDoCadastro,
  type OpcoesDoCadastro,
} from './api-do-cadastro-da-banca';

export async function abrirCadastroDaBanca(
  page: Page,
  opcoes: OpcoesDoCadastro = {},
): Promise<ServidorDoCadastro> {
  const servidor = new ServidorDoCadastro(opcoes);
  await servidor.instalar(page);
  await page.goto(URL_DO_CADASTRO);
  await expect(page.getByRole('heading', { level: 2, name: 'Dados declarados' })).toBeVisible();
  return servidor;
}

export async function simularArmazenamento(page: Page): Promise<void> {
  await page
    .context()
    .route(`${ENDERECO_DOS_ARQUIVOS}/**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>Documento de teste</p>' }),
    );
}

export function documento(page: Page, nome: string): Locator {
  return page.getByRole('article').filter({
    has: page.getByRole('heading', { name: nome, exact: true }),
  });
}

export function botaoDoArquivo(
  page: Page,
  acao: 'Abrir' | 'Baixar',
  nomeDoDocumento = 'Comprovante de residência',
): Locator {
  return page.getByRole('button', {
    name: `${acao} Arquivo 1 de ${nomeDoDocumento} (abre em nova aba)`,
  });
}

/** O valor mostrado ao lado do rótulo, na lista de rótulo e valor. */
export function valorDe(page: Page, rotulo: string): Locator {
  return page
    .getByRole('term')
    .filter({ hasText: rotulo })
    .locator('xpath=following-sibling::dd[1]');
}
