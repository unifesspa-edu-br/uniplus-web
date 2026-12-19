import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { ID_DO_PROCESSO_COMPLETO } from '../fixtures/processo-publicado-completo';
import { mockarDecisaoDaHomologacao } from '../support/api-da-decisao-da-homologacao';

const FASE = '00000000-0000-4000-8000-000000000020';
const BANCA = '00000000-0000-4000-8000-000000000021';
const ID = '00000000-0000-4000-8000-000000000001';
const ID_4 = '00000000-0000-4000-8000-000000000004';
const FAVORAVEL = '00000000-0000-4000-8000-000000000011';
const DESFAVORAVEL = '00000000-0000-4000-8000-000000000012';
const URL = `/processo-seletivo/${ID_DO_PROCESSO_COMPLETO}/fases/${FASE}/bancas/${BANCA}/decisao-da-homologacao`;

test('a consulta usa tipos de resposta aceitos pelo contrato', async ({ page }) => {
  const recusas: string[] = [];
  await mockarDecisaoDaHomologacao(page, {
    faseId: FASE,
    bancaId: BANCA,
    recusasPorAccept: recusas,
  });
  await page.goto(URL);
  await expect(page.getByRole('table')).toBeVisible();
  expect(recusas).toEqual([]);
});

async function abrir(page: Page, recusarPost = false) {
  const envios = await mockarDecisaoDaHomologacao(page, {
    faseId: FASE,
    bancaId: BANCA,
    recusarPost,
  });
  await page.goto(URL);
  await expect(page.getByRole('table')).toBeVisible();
  return envios;
}

async function abrirIndividual(page: Page, acao: 'Deferir' | 'Indeferir') {
  await page.getByRole('button', { name: `${acao} inscrição 2027000001`, exact: true }).click();
  return page.getByRole('dialog', { name: `${acao} inscrição`, exact: true });
}

async function abrirConjunto(page: Page) {
  await page.getByLabel('Sugestão da apuração').selectOption({ label: 'Sugere deferir' });
  await page.getByLabel('Parecer registrado').selectOption({ label: 'Sem parecer' });
  await expect(page.getByLabel('Sugestão da apuração')).toHaveValue('DEFERIR');
  await expect(page.getByLabel('Parecer registrado')).toHaveValue('SEM_PARECER');
  await page.getByRole('button', { name: 'Deferir 2 inscrições do filtro', exact: true }).click();
  return page.getByRole('dialog', { name: 'Deferir inscrições', exact: true });
}

function contarLeituras(page: Page) {
  const leituras: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'GET' && /\/apuracao-da-homologacao(?:\?|$)/.test(req.url()))
      leituras.push(req.url());
  });
  return leituras;
}

test('quem pode decidir vê a tabela sem CPF nem nome, inclusive inscrição sem número', async ({
  page,
}) => {
  await mockarDecisaoDaHomologacao(page, { faseId: FASE, bancaId: BANCA });
  await page.goto(
    `/processo-seletivo/${ID_DO_PROCESSO_COMPLETO}/fases/${FASE}/bancas/${BANCA}/decisao-da-homologacao`,
  );
  await page.getByLabel('Parecer registrado').selectOption({ label: 'Todas' });
  const tabela = page.getByRole('table');
  await expect(tabela.getByText('2027000001')).toBeVisible();
  await expect(tabela.getByText('2027000002')).toBeVisible();
  await expect(tabela.getByText(/Número não disponível \(código .+\)/)).toBeVisible();
  await expect(tabela).not.toContainText(/CPF|Nome/i);
});

test('deferir envia uma inscrição e relê a lista', async ({ page }) => {
  const leituras = contarLeituras(page);
  const envios = await abrir(page);
  const dialogo = await abrirIndividual(page, 'Deferir');
  await dialogo.getByLabel('Motivo').selectOption(FAVORAVEL);
  const antes = leituras.length;
  await dialogo.getByRole('button', { name: 'Deferir inscrição', exact: true }).click();
  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0].corpo).toEqual({
    resultado: 'DEFERIDA',
    motivoId: FAVORAVEL,
    inscricaoIds: [ID],
  });
  expect(envios[0].chave).toBeTruthy();
  await expect.poll(() => leituras.length).toBeGreaterThan(antes);
});

test('resultado publicado mantém a consulta e impede pareceres', async ({ page }) => {
  await mockarDecisaoDaHomologacao(page, {
    faseId: FASE,
    bancaId: BANCA,
    resultadoPublicado: true,
  });
  await page.goto(URL);
  await expect(page.getByRole('table')).toBeVisible();
  await expect(
    page.getByText('O resultado desta etapa já foi publicado e não aceita novo parecer.').first(),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Deferir|Indeferir)/ })).toHaveCount(0);
});

test('filtra inscrições com parecer e apresenta o resultado recebido', async ({ page }) => {
  await abrir(page);
  await page.getByLabel('Parecer registrado').selectOption({ label: 'Com parecer' });
  const tabela = page.getByRole('table');
  await expect(tabela.getByText('2027000002')).toBeVisible();
  await expect(tabela.getByText(/Indeferida/)).toBeVisible();
  await expect(tabela.getByText('2027000001')).toHaveCount(0);
  await page.getByLabel('Parecer registrado').selectOption({ label: 'Todas' });
  await expect(tabela.getByText('2027000001')).toBeVisible();
});

test('sem sugestão de deferimento a ação é bloqueada e explicada', async ({ page }) => {
  await abrir(page);
  const linha = page.getByRole('row').filter({ hasText: 'Número não disponível' });
  await expect(
    linha.getByRole('button', { name: 'Deferir inscrição sem número, código 000003', exact: true }),
  ).toHaveAttribute('aria-disabled', 'true');
  await expect(linha.getByText(/A apuração desta inscrição não pôde ser concluída/)).toBeVisible();
});

test('indeferir exige motivo e envia texto aparado', async ({ page }) => {
  const envios = await abrir(page);
  const dialogo = await abrirIndividual(page, 'Indeferir');
  await dialogo.getByRole('button', { name: 'Indeferir inscrição', exact: true }).click();
  await expect(dialogo.getByText('Escolha o motivo do parecer.')).toBeVisible();
  expect(envios).toHaveLength(0);
  await dialogo.getByLabel('Motivo').selectOption(DESFAVORAVEL);
  await dialogo.getByLabel('Texto complementar').fill('  Texto complementar  ');
  await dialogo.getByRole('button', { name: 'Indeferir inscrição', exact: true }).click();
  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0].corpo).toEqual({
    resultado: 'INDEFERIDA',
    motivoId: DESFAVORAVEL,
    inscricaoIds: [ID],
    textoComplementar: 'Texto complementar',
  });
});

test('deferir as inscrições do filtro confirma a contagem e envia os ids', async ({ page }) => {
  const envios = await abrir(page);
  const dialogo = await abrirConjunto(page);
  await dialogo.getByLabel('Motivo').selectOption(FAVORAVEL);
  await dialogo.getByRole('button', { name: 'Confirmar deferimento de 2 inscrições' }).click();
  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0].corpo).toEqual({
    resultado: 'DEFERIDA',
    motivoId: FAVORAVEL,
    inscricaoIds: [ID_4, ID],
  });
});

test('configuração alterada mostra aviso e relê a lista', async ({ page }) => {
  const leituras = contarLeituras(page);
  await abrir(page, true);
  const dialogo = await abrirIndividual(page, 'Deferir');
  await dialogo.getByLabel('Motivo').selectOption(FAVORAVEL);
  const antes = leituras.length;
  await dialogo.getByRole('button', { name: 'Deferir inscrição', exact: true }).click();
  await expect(
    page
      .getByText(
        'A configuração ou a sua designação mudou. A lista foi atualizada; confira antes de repetir.',
      )
      .last(),
  ).toBeVisible();
  await expect.poll(() => leituras.length).toBeGreaterThan(antes);
});

test('sem capacidade o acesso direto é negado sem consultar a lista', async ({ page }) => {
  const leituras = contarLeituras(page);
  await mockarDecisaoDaHomologacao(page, { faseId: FASE, bancaId: BANCA, negarCapacidade: true });
  await page.goto(URL);
  await expect(page).toHaveURL(/\/acesso-negado/);
  expect(leituras).toHaveLength(0);
});

test('tela e diálogo atendem WCAG AA e reflow a 320 px', async ({ page }) => {
  await abrir(page);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await page.setViewportSize({ width: 320, height: 720 });
  await assertReflowContract(page);
  await abrirConjunto(page);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await page.keyboard.press('Escape');
});
