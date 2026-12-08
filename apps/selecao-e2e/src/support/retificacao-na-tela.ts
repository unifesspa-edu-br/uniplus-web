import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import { entrarComoPersona, PDF_MINIMO } from '@uniplus/shared-e2e';
import { dadosDoAto, PERSONA, type Versao } from '../fixtures/retificacao-da-api';

const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
export const MOTIVO = 'Prorrogação fictícia das inscrições';

export async function abrirRetificacao(browser: Browser, processoId: string): Promise<Page> {
  const pagina = await entrarComoPersona(
    browser,
    APLICACAO,
    PERSONA,
    `/processo-seletivo/${processoId}`,
  );
  pagina.setDefaultTimeout(30_000);
  pagina.setDefaultNavigationTimeout(30_000);
  await pagina.getByRole('link', { name: 'Retificar processo' }).click();
  await expect(pagina.getByRole('heading', { name: 'Retificar processo seletivo' })).toBeVisible();
  return pagina;
}
export function faseDeInscricao(versao: Versao): number {
  const indice = versao.documento.cronograma.fases.findIndex(
    (fase) => fase.tipoFaseCodigo === 'INSCRICAO',
  );
  expect(indice).toBeGreaterThanOrEqual(0);
  return indice;
}
export function fimDaFase(pagina: Page, indice: number): Locator {
  return pagina.locator(`#retificacao-fase-${indice}-fim`);
}
export function inicioDaFase(pagina: Page, indice: number): Locator {
  return pagina.locator(`#retificacao-fase-${indice}-inicio`);
}
/** Apaga só o primeiro pedaço da data: o navegador passa a tratar o campo como incompleto. */
export async function deixarDataIncompleta(campo: Locator): Promise<void> {
  await campo.focus();
  await campo.press('Delete');
  await expect.poll(() => dataIncompleta(campo)).toBe(true);
}
export function dataIncompleta(campo: Locator): Promise<boolean> {
  return campo.evaluate((entrada: HTMLInputElement) => entrada.validity.badInput);
}
export async function preencherAto(pagina: Page): Promise<void> {
  const ato = dadosDoAto();
  await pagina.getByLabel('Motivo da retificação').fill(MOTIVO);
  await pagina.getByLabel('Número do edital (opcional)').fill('72');
  await pagina.getByLabel('Tipo de ato').selectOption(ato.tipoAtoCodigo);
  await pagina.getByLabel('Órgão').fill(ato.orgao);
  await pagina.getByLabel('Série').fill(ato.serie);
  await pagina.getByLabel('Ano', { exact: true }).fill(String(ato.ano));
  await pagina.getByLabel('Data do ato').fill(ato.dataDoAto);
  await pagina.getByLabel('Assinante').fill(ato.assinante);
  await enviarEdital(pagina);
}
async function enviarEdital(pagina: Page): Promise<void> {
  await pagina
    .locator('#retificacao-edital')
    .setInputFiles({ name: 'retificacao.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO });
  await expect(
    pagina.getByRole('list', { name: 'Arquivos: Edital de retificação' }).locator('.is-success'),
  ).toBeVisible({ timeout: 60_000 });
}
export async function publicar(pagina: Page): Promise<void> {
  await pagina.getByRole('button', { name: 'Publicar retificação', exact: true }).click();
  await pagina.getByRole('dialog').getByRole('button', { name: 'Publicar retificação' }).click();
}
export async function conferirFocoNoEdital(pagina: Page): Promise<void> {
  await pagina.getByRole('button', { name: 'Publicar retificação', exact: true }).click();
  await pagina
    .locator('#resumo-das-faltas')
    .getByRole('button', { name: /Edital de retificação/ })
    .click();
  const botao = pagina
    .locator('ui-file-upload')
    .filter({ has: pagina.locator('#retificacao-edital') })
    .locator('button:focus');
  await expect(botao).toBeVisible();
}
/** A lista traz uma linha por ato: a abertura, cada retificação feita pela API e a feita na tela. */
export async function conferirPublicacao(pagina: Page, retificacoesPelaApi: number): Promise<void> {
  await expect(pagina).toHaveURL(/\/publicacoes$/);
  await expect(pagina.getByRole('heading', { name: 'Publicações' })).toBeVisible();
  const publicados = pagina.getByRole('table', { name: /^Documentos publicados pelo processo/ });
  const linhas = (inicio: RegExp) => publicados.getByRole('row', { name: inicio });
  await expect(linhas(/^Edital de retificação nº 72 /)).toContainText(MOTIVO);
  await expect(linhas(/^Edital de retificação Assinado/)).toHaveCount(retificacoesPelaApi);
  await expect(linhas(/^Edital de abertura /)).toHaveCount(1);
  // cabeçalho, abertura e retificação da tela, mais as da API: nenhum ato gravado duas vezes
  await expect(publicados.getByRole('row')).toHaveCount(3 + retificacoesPelaApi);
}
