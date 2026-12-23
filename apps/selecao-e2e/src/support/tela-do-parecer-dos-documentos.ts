import { expect, type Locator, type Page } from '@playwright/test';
import {
  ITENS_DA_CONFERENCIA,
  MOTIVO_FAVORAVEL,
  MOTIVO_ILEGIVEL,
  URL_DA_ANALISE,
  URL_DO_CADASTRO,
  IDENTIDADE,
  CONTRACHEQUE,
  IMPOSTO,
} from '../fixtures/parecer-dos-documentos';
import { ServidorDoParecer, type OpcoesDoParecer } from './api-do-parecer-dos-documentos';

export const TEXTO_DA_DECISAO = 'O valor do contracheque não está legível.';

export async function abrirLista(page: Page, opcoes: OpcoesDoParecer = {}) {
  const servidor = new ServidorDoParecer(opcoes);
  await servidor.instalar(page);
  await page.goto(URL_DA_ANALISE);
  await expect(page.getByRole('heading', { level: 1, name: 'Análise documental' })).toBeVisible();
  return servidor;
}

export async function abrirCadastro(
  page: Page,
  servidor = new ServidorDoParecer(),
): Promise<ServidorDoParecer> {
  await servidor.instalar(page);
  await page.goto(URL_DO_CADASTRO);
  await esperarCadastro(page);
  return servidor;
}

export async function esperarCadastro(page: Page): Promise<void> {
  await expect(
    page.getByRole('heading', { level: 2, name: 'Documentos', exact: true }),
  ).toBeVisible();
}

export function documento(page: Page, titulo: string): Locator {
  const [exigencia] = titulo.split(', ');
  return page.getByRole('article', { name: exigencia, exact: true });
}

export async function decidir(page: Page, titulo: string, resultado: string): Promise<void> {
  await documento(page, titulo).getByText(resultado, { exact: true }).click();
}

export function motivoDe(page: Page, titulo: string): Locator {
  return documento(page, titulo).getByRole('combobox', { name: 'Motivo' });
}

export function textoDe(page: Page, titulo: string): Locator {
  return documento(page, titulo).getByRole('textbox', { name: 'Texto da decisão' });
}

export function itensDoEditalDe(page: Page, titulo: string): Locator {
  return documento(page, titulo).getByRole('textbox', { name: 'Itens do edital (opcional)' });
}

export async function recusarDocumento(page: Page, titulo: string): Promise<void> {
  await decidir(page, titulo, 'Não aceito');
  await motivoDe(page, titulo).selectOption({ label: MOTIVO_ILEGIVEL });
  await textoDe(page, titulo).fill(TEXTO_DA_DECISAO);
}

export function itemDaConferencia(page: Page, texto: string): Locator {
  return page.getByRole('group', { name: texto });
}

export async function marcarAConferencia(page: Page): Promise<void> {
  for (const { texto } of ITENS_DA_CONFERENCIA) {
    await itemDaConferencia(page, texto).getByText('Atendido', { exact: true }).click();
  }
}

export async function aceitarTudo(page: Page): Promise<void> {
  for (const titulo of [IDENTIDADE, CONTRACHEQUE, IMPOSTO]) {
    await decidir(page, titulo, 'Aceito');
  }
}

export async function justificarOAceite(page: Page, texto: string): Promise<void> {
  await motivoFavoravel(page).selectOption({ label: MOTIVO_FAVORAVEL });
  await page.getByRole('textbox', { name: 'Justificativa do aceite' }).fill(texto);
}

export function motivoFavoravel(page: Page): Locator {
  return page.getByRole('combobox', { name: 'Motivo favorável' });
}

export function botaoDeRegistrar(page: Page): Locator {
  return page.getByRole('button', { name: 'Registrar parecer' });
}

/** Parecer válido com o contracheque não aceito. */
export async function preencherComUmaRecusa(page: Page): Promise<void> {
  await decidir(page, IDENTIDADE, 'Aceito');
  await recusarDocumento(page, CONTRACHEQUE);
  await decidir(page, IMPOSTO, 'Aceito');
  await marcarAConferencia(page);
}

export function valorDe(page: Page, rotulo: string): Locator {
  return page
    .locator('dl')
    .filter({ has: page.getByText(rotulo, { exact: true }) })
    .locator('dd');
}

export function botaoDeArquivo(page: Page, acao: string, titulo: string): Locator {
  const name = `${acao} Arquivo 1 de ${titulo} (abre em nova aba)`;
  return page.getByRole('button', { name, exact: true });
}

/** A aba nova não sai da máquina de teste: o endereço do armazenamento é simulado. */
export async function simularArmazenamento(page: Page): Promise<void> {
  await page
    .context()
    .route('https://arquivos.exemplo.invalid/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>Documento de teste</p>' }),
    );
}

export function dialogoDaDevolucao(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Devolver para nova análise' });
}

export function botaoDeDevolver(page: Page): Locator {
  return page.getByRole('button', { name: 'Devolver para nova análise' });
}
