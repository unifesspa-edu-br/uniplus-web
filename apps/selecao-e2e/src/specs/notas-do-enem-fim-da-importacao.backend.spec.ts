import type { SituacaoDaImportacaoDasNotasDto } from '@uniplus/shared-data/selecao';
import {
  chamarApi,
  entrarComoPersona,
  horizontalOverflow,
  runAxeWcagAA,
} from '@uniplus/shared-e2e';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures/auth.fixture';
import { FERNANDA, linha } from '../fixtures/arquivo-do-inep-sintetico';
import { reterCalculoDaClassificacao } from '../fixtures/calculo-retido';
import { designarTitularNaBancaDeImportacao } from '../fixtures/designacao-da-banca-do-inep';
import { concederPerfisDoOperadorDoEnem } from '../fixtures/perfis-do-operador-do-enem';
import {
  etapaDeNotasDoEnem,
  processoDasNotasDoEnem,
  processoDasNotasDoEnemComClassificacao,
} from '../fixtures/processo-das-notas-do-enem';
import {
  escolherLeiauteSeHouverOpcoes,
  gerarEnvioEBaixarCpfs,
  importarArquivo,
} from '../support/envio-e-importacao-reais';
import {
  escolherParteDeRetorno,
  identificadoresDe,
} from '../support/passos-da-tela-de-notas-do-enem';

/**
 * Confirmação do fim da importação das notas do ENEM contra a API real, sem resposta simulada.
 * Roda só com `E2E_BACKEND_REAL=1`. O caso do cálculo em andamento pede também
 * `E2E_POSTGRES_DESCARTAVEL`, o contêiner do banco da pilha descartável.
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const PRESIDENCIA = 'diogo.souza';
/** Designada como integrante da banca de importação: tem a permissão, mas não preside. */
const INTEGRANTE = 'betina.neves';
/** Tem inscrição enviada no processo e recebe o mesmo perfil de quem opera. */
const INSCRITA = 'helena.rezende';

const CONFIRMAR = 'Confirmar o fim da importação';
/** A largura que a página tem de atender sem rolagem lateral (WCAG 2.1, critério 1.4.10). */
const TELA_ESTREITA = { width: 320, height: 640 };
/** A situação relê as inscrições e leva segundos. */
const LEITURA_DA_SITUACAO_MS = 30_000;
/** A tela pergunta pelo cálculo em 5, 10, 15 e depois a cada 30 segundos. */
const CALCULO_PRONTO_NA_TELA_MS = 90_000;
const EDICOES = ['2024', '2025', '2026'] as const;
const INCOMPLETA = 'uniplus.selecao.notas_do_enem.consulta_do_inep_incompleta';
const SEM_ITEM = 'uniplus.selecao.classificacao.item_sem_decisao_de_classificacao';
const COM_HOMOLOGACAO = 'uniplus.selecao.classificacao.homologacao_das_inscricoes_sem_calculo';
const IMPEDIDA = 'uniplus.auth.impedido_por_inscricao_no_processo';
const RECUSA_DA_INSCRITA =
  'Você não pode atuar neste processo seletivo. Peça a outra pessoa da equipe que realize a operação.';
const MIDIA_DA_SITUACAO = 'application/vnd.uniplus.situacao-da-importacao-das-notas.v1+json';
const MIDIA_DA_CONFIRMACAO = 'application/vnd.uniplus.confirmacao-da-importacao-das-notas.v1+json';

interface Recusa {
  readonly code?: string;
  readonly detail?: string;
  readonly errors?: readonly { readonly code: string; readonly message: string }[];
}

async function rotaDaConfirmacao(processoId: string): Promise<string> {
  const etapaId = await etapaDeNotasDoEnem(processoId);
  return `/api/selecao/processos-seletivos/${processoId}/etapas/${etapaId}/confirmacoes-da-importacao-das-notas`;
}

async function situacaoNaApi(processoId: string): Promise<SituacaoDaImportacaoDasNotasDto> {
  const resposta = await chamarApi<SituacaoDaImportacaoDasNotasDto>(
    PRESIDENCIA,
    'GET',
    await rotaDaConfirmacao(processoId),
    { cabecalhos: { accept: MIDIA_DA_SITUACAO } },
  );
  expect(resposta.status).toBe(200);
  return resposta.corpo;
}

async function confirmarPelaApi(persona: string, processoId: string) {
  return chamarApi<Recusa>(persona, 'POST', await rotaDaConfirmacao(processoId), {
    cabecalhos: { accept: MIDIA_DA_CONFIRMACAO },
  });
}

function abrirNotas(
  browser: Parameters<typeof entrarComoPersona>[0],
  persona: string,
  processoId: string,
): Promise<Page> {
  const rota = `/processo-seletivo/${processoId}/notas-do-enem`;
  return entrarComoPersona(browser, APP, persona, rota);
}

/** A seção já com a situação lida e sem releitura em curso. */
async function secaoConferida(page: Page): Promise<Locator> {
  const secao = page.getByRole('region', { name: 'Fim da importação' });
  await expect(secao.getByText(/^Conferido em /)).toBeVisible({ timeout: LEITURA_DA_SITUACAO_MS });
  await expect(secao.getByRole('status').filter({ hasText: 'Atualizando' })).toHaveCount(0);
  return secao;
}

function impedimentosNaTela(secao: Locator): Locator {
  return secao.locator('h3:text-is("Impedimentos") + ul > li > p:first-child');
}

/**
 * O controle cabe inteiro na tela, nem o bloco nem a página sobram para o lado e a análise,
 * contraste incluído, não aponta violação. O bloco é medido à parte porque o conteúdo do painel
 * esconde a sobra, que então não aparece na página. As conferências não interrompem o teste: os
 * casos seguintes dependem dele.
 */
async function conferirEmTelaEstreita(
  page: Page,
  bloco: Locator,
  controle: Locator,
): Promise<void> {
  await controle.scrollIntoViewIfNeeded();
  await expect.soft(controle).toBeInViewport({ ratio: 1 });
  expect.soft(await bloco.evaluate((caixa) => caixa.scrollWidth - caixa.clientWidth)).toBe(0);
  expect.soft(await horizontalOverflow(page)).toEqual([]);
  expect.soft(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
}

/** O botão indisponível continua focável e diz o motivo; acioná-lo não abre nem envia nada. */
async function conferirQueNaoConfirma(page: Page, secao: Locator): Promise<void> {
  const envios: string[] = [];
  page.on('request', (pedido) => {
    if (pedido.method() === 'POST') envios.push(pedido.url());
  });
  const botao = secao.getByRole('button', { name: CONFIRMAR });
  await expect(botao).toHaveAttribute('aria-disabled', 'true');
  await expect(botao).toHaveAccessibleDescription(
    'Para confirmar, resolva os impedimentos listados acima.',
  );
  await botao.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(envios).toEqual([]);
}

async function tabularAte(page: Page, alvo: Locator, maximo: number): Promise<void> {
  for (let passo = 0; passo < maximo; passo++) {
    await page.keyboard.press('Tab');
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  await expect(alvo).toBeFocused();
}

test.describe('Fim da importação: processo cujas inscrições não podem ser conferidas', () => {
  let processoId = '';

  test.beforeAll(async () => {
    test.setTimeout(1_800_000);
    await concederPerfisDoOperadorDoEnem(PRESIDENCIA);
    processoId = await processoDasNotasDoEnem();
    await designarTitularNaBancaDeImportacao(processoId, PRESIDENCIA);
  });

  test('mostra todos os impedimentos, a consulta ainda não conferida e não deixa confirmar', async ({
    browser,
  }) => {
    const { impedimentos } = await situacaoNaApi(processoId);
    expect(impedimentos.map((causa) => causa.codigo)).toEqual([SEM_ITEM, COM_HOMOLOGACAO]);
    const page = await abrirNotas(browser, PRESIDENCIA, processoId);
    const secao = await secaoConferida(page);

    await expect(impedimentosNaTela(secao)).toHaveText(impedimentos.map((causa) => causa.mensagem));
    await expect(secao.locator('td[data-label="Consulta ao INEP"]')).toHaveText(
      EDICOES.map(() => 'Ainda não conferida'),
    );
    await expect(secao.getByText('Os avisos ainda não puderam ser conferidos.')).toBeVisible();
    await conferirQueNaoConfirma(page, secao);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    await page.setViewportSize(TELA_ESTREITA);
    await conferirEmTelaEstreita(page, secao, secao.getByRole('button', { name: CONFIRMAR }));
    const recusa = await confirmarPelaApi(PRESIDENCIA, processoId);
    expect(recusa.status).toBe(422);
    expect(recusa.corpo.errors?.map((erro) => erro.code)).toEqual([SEM_ITEM, COM_HOMOLOGACAO]);
    await page.context().close();
  });
});

test.describe('Fim da importação: da consulta incompleta à classificação calculada', () => {
  test.describe.configure({ mode: 'serial' });
  let processoId = '';

  test.beforeAll(async () => {
    test.setTimeout(1_800_000);
    await concederPerfisDoOperadorDoEnem(PRESIDENCIA);
    processoId = await processoDasNotasDoEnemComClassificacao();
    await designarTitularNaBancaDeImportacao(processoId, PRESIDENCIA);
    for (const persona of [INTEGRANTE, INSCRITA]) await concederPerfisDoOperadorDoEnem(persona);
  });

  test('a consulta incompleta impede, e o impedimento sai com as três edições importadas', async ({
    browser,
  }) => {
    test.setTimeout(300_000);
    const page = await abrirNotas(browser, PRESIDENCIA, processoId);
    const secao = await secaoConferida(page);
    await conferirConsultaIncompleta(secao, processoId);
    await conferirQueNaoConfirma(page, secao);

    await importarEdicao(page, '2025', 1);
    await expect(
      secao.getByText('Edições com consulta incompleta: 2024, 2026.').first(),
    ).toBeVisible();
    await importarEdicao(page, '2024', 2);
    await importarEdicao(page, '2026', 3);

    await expect(secao.getByText('Nada impede a confirmação.')).toBeVisible({
      timeout: LEITURA_DA_SITUACAO_MS,
    });
    await expect(secao.getByText('Nenhum aviso.')).toBeVisible();
    await expect(secao.locator('td[data-label="Consulta ao INEP"]')).toHaveText(
      EDICOES.map(() => 'Completa'),
    );
    await page.context().close();
  });

  test('em 320 px, a seção e o diálogo não rolam de lado e os botões são alcançáveis', async ({
    browser,
  }) => {
    const page = await abrirNotas(browser, PRESIDENCIA, processoId);
    await page.setViewportSize(TELA_ESTREITA);
    const secao = await secaoConferida(page);
    const botao = secao.getByRole('button', { name: CONFIRMAR });
    await conferirEmTelaEstreita(page, secao, botao);

    await botao.click();
    const dialogo = page.getByRole('dialog', { name: CONFIRMAR });
    await expect(dialogo).toBeVisible();
    for (const nome of ['Cancelar', 'Confirmar']) {
      const controle = dialogo.getByRole('button', { name: nome, exact: true });
      await conferirEmTelaEstreita(page, dialogo, controle);
    }
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogo).toBeHidden();
    await page.context().close();
  });

  test('integrante da banca com a permissão, sem presidir, não vê o botão', async ({ browser }) => {
    const page = await abrirNotas(browser, INTEGRANTE, processoId);
    const secao = await secaoConferida(page);

    await expect(secao.getByText('Nada impede a confirmação.')).toBeVisible();
    await expect(secao.getByRole('button', { name: 'Atualizar situação' })).toBeVisible();
    await expect(secao.getByRole('button', { name: CONFIRMAR })).toHaveCount(0);
    expect((await confirmarPelaApi(INTEGRANTE, processoId)).status).toBe(404);
    expect((await situacaoNaApi(processoId)).confirmacao).toBeNull();
    await page.context().close();
  });

  test('quem tem inscrição no processo é recusado pela API e não entra na tela', async ({
    browser,
  }) => {
    const recusa = await confirmarPelaApi(INSCRITA, processoId);
    expect(recusa.status).toBe(403);
    expect(recusa.corpo.code).toBe(IMPEDIDA);
    expect(recusa.corpo.detail).toBe(RECUSA_DA_INSCRITA);
    expect((await situacaoNaApi(processoId)).confirmacao).toBeNull();

    const page = await abrirNotas(browser, INSCRITA, processoId);

    await expect(page.getByRole('heading', { level: 1, name: 'Acesso negado' })).toBeVisible();
    await expect(page.getByRole('button', { name: CONFIRMAR })).toHaveCount(0);
    await page.context().close();
  });

  test('a presidência confirma só pelo teclado e acompanha o cálculo até ficar pronto', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const page = await abrirNotas(browser, PRESIDENCIA, processoId);
    const secao = await secaoConferida(page);
    const dialogo = await abrirConfirmacaoPeloTeclado(page, secao);
    const liberarCalculo = await reterCalculoDaClassificacao();
    try {
      await confirmarPeloTeclado(page, dialogo);
      await conferirCalculoEmAndamento(page, secao);
      expect((await situacaoNaApi(processoId)).calculo.situacao.codigo).toBe('EM_ANDAMENTO');
    } finally {
      await liberarCalculo();
    }

    await expect(
      secao.getByRole('status').filter({ hasText: 'Classificação calculada' }),
    ).toBeVisible({ timeout: CALCULO_PRONTO_NA_TELA_MS });
    const depois = await situacaoNaApi(processoId);
    expect(depois.calculo.situacao.codigo).toBe('CALCULADA');
    expect(depois.confirmacao?.vale).toBe(true);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    await page.context().close();
  });
});

async function conferirConsultaIncompleta(secao: Locator, processoId: string): Promise<void> {
  const { impedimentos } = await situacaoNaApi(processoId);
  expect(impedimentos.length).toBeGreaterThan(0);
  expect(impedimentos.map((causa) => causa.codigo)).toEqual(impedimentos.map(() => INCOMPLETA));
  await expect(impedimentosNaTela(secao)).toHaveText(impedimentos.map((causa) => causa.mensagem));
  await expect(secao.locator('td[data-label="Consulta ao INEP"]')).toHaveText(
    EDICOES.map(() => 'Incompleta'),
  );
  await expect(
    secao.getByText('Edições com consulta incompleta: 2024, 2025, 2026.').first(),
  ).toBeVisible();
}

/** Gera o envio da edição e importa o retorno com todos os CPFs dele. */
async function importarEdicao(page: Page, edicao: string, sequencia: number): Promise<void> {
  const envio = page.getByRole('region', { name: 'Enviar CPFs ao INEP' });
  const importacao = page.getByRole('region', { name: 'Importar o retorno do INEP' });
  const cpfs = await gerarEnvioEBaixarCpfs(page, envio, importacao, edicao);
  await importacao.getByLabel('Edição do ENEM').selectOption(edicao);
  await escolherParteDeRetorno(page, 1);
  await escolherLeiauteSeHouverOpcoes(
    importacao,
    'Leiaute do arquivo de retorno',
    'INEP_ENEM_RETORNO|v1',
  );
  const linhas = cpfs.map((cpf, indice) => linha(FERNANDA, indice + 1, cpf, sequencia));
  await importarArquivo(importacao, `retorno-inep-${edicao}.txt`, linhas);
  await expect(importacao.getByRole('heading', { name: 'Resultado da importação' })).toBeVisible();
}

async function abrirConfirmacaoPeloTeclado(page: Page, secao: Locator): Promise<Locator> {
  const botao = secao.getByRole('button', { name: CONFIRMAR });
  await expect(botao).not.toHaveAttribute('aria-disabled', 'true');
  await tabularAte(page, botao, 150);
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog', { name: CONFIRMAR });
  await expect(dialogo).toContainText('o cálculo da classificação começa');
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  return dialogo;
}

async function confirmarPeloTeclado(page: Page, dialogo: Locator): Promise<void> {
  await tabularAte(page, dialogo.getByRole('button', { name: 'Confirmar', exact: true }), 10);
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeHidden();
}

async function conferirCalculoEmAndamento(page: Page, secao: Locator): Promise<void> {
  await expect(
    page.getByText('Fim da importação confirmado', { exact: true }).first(),
  ).toBeVisible();
  await expect(secao.getByRole('heading', { name: 'Fim da importação' })).toBeFocused();
  await expect(
    secao.getByRole('status').filter({ hasText: 'Classificação em cálculo' }),
  ).toBeVisible();
  await expect(secao.getByRole('button', { name: CONFIRMAR })).toHaveCount(0);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
}
