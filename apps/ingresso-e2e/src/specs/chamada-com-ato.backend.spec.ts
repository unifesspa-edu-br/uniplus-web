import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { expect, test, type Page, type Response } from '@playwright/test';
import { entrarComoPersona, PRAZO_DA_RESPOSTA_DA_API_REAL_MS } from '@uniplus/shared-e2e';

/**
 * Publica na API real uma chamada com o ato de convocação e confere as recusas seguintes. Publicar não
 * se desfaz: cada execução usa um processo novo, descrito no arquivo de `E2E_CENARIO_DA_CHAMADA`, com o
 * PDF do ato (`ato.pdf`) na mesma pasta.
 */

const PRAZO_DO_CENARIO_MS = 180_000;
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4201';
const ARQUIVO_DO_CENARIO = process.env['E2E_CENARIO_DA_CHAMADA'] ?? '';
const CONTA = 'carga.presidencia';
const HORA_MS = 3_600_000;
/** O envio do ato só termina depois de o verificador de arquivos responder. */
const PRAZO_DA_VERIFICACAO_DO_ARQUIVO_MS = 2 * PRAZO_DA_RESPOSTA_DA_API_REAL_MS;

interface Cenario {
  processoId: string;
  faseChave: string;
  nomeDoProcesso: string;
  totalDeConvocados: number;
  cursos: { codigo: string; nome: string }[];
}

interface Causa {
  code: string;
  field?: string | null;
}

function lerCenario(): Cenario {
  return JSON.parse(readFileSync(ARQUIVO_DO_CENARIO, 'utf8')) as Cenario;
}

const rotaDaFase = ({ processoId, faseChave }: Cenario) => `/chamadas/${processoId}/${faseChave}`;

/** Data e hora de Belém (UTC−3, sem horário de verão), como o campo da tela recebe. */
function emBelem(deslocamentoMs: number): string {
  return new Date(Date.now() + deslocamentoMs - 3 * HORA_MS).toISOString().slice(0, 16);
}

function esperarProposta(pagina: Page, numero: number): Promise<Response> {
  return pagina.waitForResponse((resposta) =>
    resposta.url().endsWith(`/chamadas/proposta?numero=${numero}`),
  );
}

/** Todas as causas da recusa, na ordem em que a API as deu. */
async function recusa(resposta: Response) {
  const corpo = (await resposta.json()) as Causa & { errors?: Causa[] };
  const causas = (corpo.errors ?? [corpo]).map(({ code, field }) => ({
    code,
    field: field ?? null,
  }));
  return { status: resposta.status(), causas };
}

async function verOsTotais(pagina: Page, cenario: Cenario): Promise<void> {
  await expect(pagina.getByRole('heading', { level: 1, name: 'Preparar chamada' })).toBeVisible();
  await expect(pagina.getByText(cenario.nomeDoProcesso)).toBeVisible();
  await pagina.getByLabel('Número da chamada').fill('1');
  await pagina.getByRole('button', { name: 'Ver os totais' }).click();
  await expect(pagina.getByRole('heading', { name: 'Totais da 1ª chamada' })).toBeVisible();
  await expect(
    pagina.getByText(
      `Total de convocados: ${cenario.totalDeConvocados}. Cursos: ${cenario.cursos.length}.`,
    ),
  ).toBeVisible();
  for (const { codigo } of cenario.cursos) {
    await expect(pagina.getByRole('rowheader', { name: new RegExp(codigo) })).toBeVisible();
  }
}

async function preencherAChamada(pagina: Page): Promise<void> {
  await pagina.getByLabel('Início do envio').fill(emBelem(HORA_MS));
  await pagina.getByLabel('Fim do envio').fill(emBelem(72 * HORA_MS));
  await pagina.getByLabel('Data do ato').fill(emBelem(0).slice(0, 10));
  await pagina.getByLabel('Quem assina').fill('Marina Teste');
  const principal = pagina.locator('ui-file-upload').first().locator('input[type=file]');
  await principal.setInputFiles(path.join(path.dirname(ARQUIVO_DO_CENARIO), 'ato.pdf'));
  const arquivo = pagina
    .getByRole('list', { name: 'Arquivos: Documento principal', exact: true })
    .getByRole('listitem')
    .filter({ has: pagina.getByText('ato.pdf', { exact: true }) });
  await expect(arquivo.getByText('Envio concluído', { exact: true })).toBeVisible({
    timeout: PRAZO_DA_VERIFICACAO_DO_ARQUIVO_MS,
  });
}

async function publicar(pagina: Page, cenario: Cenario): Promise<void> {
  await pagina.getByRole('button', { name: 'Publicar chamada' }).click();
  const dialogo = pagina.getByRole('dialog', { name: 'Publicar a chamada?' });
  await expect(
    dialogo.getByText(`1ª chamada, com ${cenario.totalDeConvocados} convocados.`),
  ).toBeVisible();
  const gravacao = pagina.waitForResponse(
    (resposta) => resposta.request().method() === 'POST' && resposta.url().endsWith('/chamadas'),
  );
  await dialogo.getByRole('button', { name: 'Confirmar a publicação' }).click();
  expect((await gravacao).status()).toBe(201);
}

async function verAPublicada(pagina: Page, cenario: Cenario): Promise<void> {
  await expect(pagina).toHaveURL(new RegExp(`${rotaDaFase(cenario)}/[0-9a-f-]{36}$`));
  await expect(pagina.getByRole('heading', { level: 1, name: '1ª chamada' })).toBeVisible();
  const convocados = pagina.locator('dt:text-is("Convocados") + dd');
  await expect(convocados).toHaveText(`${cenario.totalDeConvocados}`);
  await pagina.getByRole('link', { name: 'Voltar às chamadas' }).click();
  await expect(pagina.getByRole('link', { name: '1ª chamada' })).toBeVisible();
}

/** A tela abre no número seguinte, e a 2ª chamada depende da lista de espera. */
async function recusarASegunda(pagina: Page): Promise<void> {
  const proposta = esperarProposta(pagina, 2);
  await pagina.getByRole('link', { name: 'Preparar chamada' }).click();
  expect(await recusa(await proposta)).toEqual({
    status: 422,
    causas: [{ code: 'uniplus.ingresso.chamada.lista_de_espera_indisponivel', field: null }],
  });
  const aviso = pagina.getByRole('alert').filter({ hasText: 'Não é possível preparar' });
  await expect(aviso).toContainText('o sistema ainda não monta chamadas com lista de espera');
  await expect(pagina.getByRole('button', { name: 'Publicar chamada' })).toBeHidden();
}

async function recusarONumeroUsado(pagina: Page): Promise<void> {
  const proposta = esperarProposta(pagina, 1);
  await pagina.getByLabel('Número da chamada').fill('1');
  await pagina.getByRole('button', { name: 'Ver os totais' }).click();
  expect(await recusa(await proposta)).toEqual({
    status: 409,
    causas: [{ code: 'uniplus.ingresso.chamada.numero_ja_usado', field: null }],
  });
  await expect(pagina.getByText('Confira o número da próxima chamada desta fase.')).toBeVisible();
  await expect(pagina.getByLabel('Número da chamada')).toHaveAttribute('aria-invalid', 'true');
  await expect(pagina.getByText('Não é possível preparar esta chamada')).toBeHidden();
}

test('publica a chamada com o ato, mostra a publicada e recusa as seguintes', async ({
  browser,
}) => {
  test.skip(
    ARQUIVO_DO_CENARIO === '',
    'Informe E2E_CENARIO_DA_CHAMADA com o chamada.json gerado por «carga.sh --chamada».',
  );
  test.setTimeout(PRAZO_DO_CENARIO_MS);
  const cenario = lerCenario();
  const destino = `${rotaDaFase(cenario)}/nova`;
  const pagina = await entrarComoPersona(browser, APLICACAO, CONTA, destino);
  try {
    await verOsTotais(pagina, cenario);
    await preencherAChamada(pagina);
    await publicar(pagina, cenario);
    await verAPublicada(pagina, cenario);
    await recusarASegunda(pagina);
    await recusarONumeroUsado(pagina);
  } finally {
    await pagina.context().close();
  }
});
