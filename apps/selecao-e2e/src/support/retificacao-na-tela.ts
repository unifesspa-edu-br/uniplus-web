import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import { entrarComoPersona, PDF_MINIMO } from '@uniplus/shared-e2e';
import { dadosDoAto, PERSONA, type Versao } from '../fixtures/retificacao-da-api';
import { listaDeArquivos } from './envio-de-arquivos-na-tela';

const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
export const MOTIVO = 'Prorrogação fictícia das inscrições';
const NUMERO_DO_EDITAL = '72';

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
  await pagina.getByLabel('Número do edital (opcional)').fill(NUMERO_DO_EDITAL);
  await pagina.getByLabel('Tipo de ato').selectOption(ato.tipoAtoCodigo);
  await pagina.getByLabel('Órgão', { exact: true }).fill(ato.orgao);
  await pagina.getByLabel('Série').fill(ato.serie);
  await pagina.getByLabel('Ano', { exact: true }).fill(String(ato.ano));
  await pagina.getByLabel('Data do ato').fill(ato.dataDoAto);
  await pagina.getByLabel('Assinante', { exact: true }).fill(ato.assinante);
  await enviarEdital(pagina);
}
async function enviarEdital(pagina: Page): Promise<void> {
  await pagina
    .locator('#retificacao-edital')
    .setInputFiles({ name: 'retificacao.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO });
  await expect(editalEnviado(pagina)).toBeVisible({ timeout: 60_000 });
}
function editalEnviado(pagina: Page): Locator {
  return listaDeArquivos(pagina, 'Edital de retificação').locator('.is-success');
}
export async function conferirAtoPreservado(pagina: Page): Promise<void> {
  const ato = dadosDoAto();
  await expect(pagina.getByLabel('Motivo da retificação')).toHaveValue(MOTIVO);
  await expect(pagina.getByLabel('Número do edital (opcional)')).toHaveValue(NUMERO_DO_EDITAL);
  await expect(pagina.getByLabel('Tipo de ato')).toHaveValue(ato.tipoAtoCodigo);
  await expect(pagina.getByLabel('Órgão', { exact: true })).toHaveValue(ato.orgao);
  await expect(pagina.getByLabel('Série')).toHaveValue(ato.serie);
  await expect(pagina.getByLabel('Ano', { exact: true })).toHaveValue(String(ato.ano));
  await expect(pagina.getByLabel('Data do ato')).toHaveValue(ato.dataDoAto);
  await expect(pagina.getByLabel('Assinante', { exact: true })).toHaveValue(ato.assinante);
  await expect(editalEnviado(pagina)).toBeVisible();
}
export async function analisar(pagina: Page): Promise<void> {
  const resposta = pagina.waitForResponse(
    (item) =>
      item.request().method() === 'POST' &&
      new URL(item.url()).pathname.endsWith('/retificacoes/analise'),
  );
  await pagina.getByRole('button', { name: 'Enviar retificação', exact: true }).click();
  expect((await resposta).request().headers()['if-match']).toBeTruthy();
}
export function confirmacao(pagina: Page): Locator {
  return pagina.getByRole('dialog', { name: 'Enviar retificação', exact: true });
}
export async function publicar(pagina: Page): Promise<void> {
  await analisar(pagina);
  const resposta = pagina.waitForResponse(
    (item) =>
      item.request().method() === 'POST' && new URL(item.url()).pathname.endsWith('/retificacoes'),
  );
  await confirmacao(pagina)
    .getByRole('button', { name: 'Enviar retificação', exact: true })
    .click();
  expect((await resposta).request().headers()['if-match']).toBeTruthy();
}
export async function conferirFocoNoEdital(pagina: Page): Promise<void> {
  await pagina.getByRole('button', { name: 'Enviar retificação', exact: true }).click();
  await pagina
    .locator('#resumo-das-faltas')
    .getByRole('button', {
      name: 'Edital de retificação: Envie o PDF do edital de retificação.',
      exact: true,
    })
    .click();
  const botao = pagina
    .locator('ui-file-upload')
    .filter({ has: pagina.locator('#retificacao-edital') })
    .locator('button:focus');
  await expect(botao).toBeVisible();
}
/** A lista traz uma linha por ato: a abertura, cada retificação feita pela API e a feita na tela. */
export async function conferirPublicacao(pagina: Page, retificacoesPelaApi: number): Promise<void> {
  await conferirTelaDePublicacoes(pagina);
  const publicados = pagina.getByRole('table', { name: /^Documentos publicados pelo processo/ });
  const linhas = (inicio: RegExp) => publicados.getByRole('row', { name: inicio });
  await expect(linhas(new RegExp(`^Edital de retificação nº ${NUMERO_DO_EDITAL} `))).toContainText(
    MOTIVO,
  );
  await expect(linhas(/^Edital de retificação Assinado/)).toHaveCount(retificacoesPelaApi);
  await expect(linhas(/^Edital de abertura /)).toHaveCount(1);
  // cabeçalho, abertura e retificação da tela, mais as da API: nenhum ato gravado duas vezes
  await expect(publicados.getByRole('row')).toHaveCount(3 + retificacoesPelaApi);
}
export async function conferirTelaDePublicacoes(pagina: Page): Promise<void> {
  await expect(pagina).toHaveURL(/\/retificacao$/);
  await expect(
    pagina.getByRole('heading', { name: 'Versão publicada', exact: true }),
  ).toBeVisible();
  await expect(
    pagina
      .locator('#retificacao-enviada:focus')
      .filter({ hasText: 'Retificação enviada. A versão nova está publicada.' }),
  ).toBeInViewport();
  await pagina.getByRole('link', { name: 'Ver Publicações', exact: true }).click();
  await expect(pagina).toHaveURL(/\/publicacoes$/);
  await expect(pagina.getByRole('heading', { name: 'Publicações' })).toBeVisible();
}
