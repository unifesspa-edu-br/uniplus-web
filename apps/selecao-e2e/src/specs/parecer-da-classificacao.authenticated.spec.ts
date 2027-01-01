import { expect, test, type Locator, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { ID_DO_PROCESSO_COMPLETO } from '../fixtures/processo-publicado-completo';
import {
  BANCA_DA_CLASSIFICACAO,
  CALCULO,
  FASE_DA_CLASSIFICACAO,
  INSCRICOES_ELIMINADAS,
  LINHAS_DO_PARECER,
  MOTIVO_DESFAVORAVEL,
  mockarParecerDaClassificacao,
} from '../support/api-do-parecer-da-classificacao';
import {
  mockarParecerDaClassificacaoComProximaPagina,
  mockarParecerDaClassificacaoInterrompido,
} from '../support/api-do-parecer-da-classificacao-cenarios';
import { problema } from '../support/api-do-parecer-dos-documentos';
import { instalarPreferencia } from '../support/tema';

const URL = `/processo-seletivo/${ID_DO_PROCESSO_COMPLETO}/fases/${FASE_DA_CLASSIFICACAO}/bancas/${BANCA_DA_CLASSIFICACAO}/parecer-da-classificacao`;

async function abrir(page: Page) {
  const simulacao = await mockarParecerDaClassificacao(page);
  await page.goto(URL);
  await expect(page.getByRole('table')).toBeVisible();
  return simulacao;
}

async function abrirComParecer(page: Page) {
  const simulacao = await mockarParecerDaClassificacao(page);
  simulacao.comParecer = true;
  await page.goto(URL);
  const botao = page.getByRole('button', {
    name: 'Ver os dados e o parecer da inscrição 2027000002',
  });
  const dialogo = page.getByRole('dialog', { name: 'Dados e parecer da inscrição 2027000002' });
  await expect(botao).toBeVisible();
  return { simulacao, botao, dialogo };
}

/** Roda no navegador: a altura que um trecho ocupa na tela, medida no próprio texto. */
function medirTrecho(raiz: Element, procurado: string) {
  const textos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  let no = textos.nextNode();
  while (no && !no.textContent?.includes(procurado)) no = textos.nextNode();
  if (!no?.textContent) throw new Error(`Trecho não encontrado: ${procurado}`);
  const faixa = document.createRange();
  faixa.setStart(no, no.textContent.indexOf(procurado));
  faixa.setEnd(no, no.textContent.indexOf(procurado) + procurado.length);
  const { top, bottom } = faixa.getBoundingClientRect();
  return { top, bottom };
}

/** O que sobra dentro de uma área com rolagem própria não alarga o documento: mede a área. */
async function expectSemRolagemLateral(area: Locator) {
  const sobra = await area.evaluate((elemento) => elemento.scrollWidth - elemento.clientWidth);
  expect(sobra).toBeLessThanOrEqual(1);
}

async function abrirDesfavoravelDaPagina(page: Page) {
  await page.getByRole('button', { name: 'Parecer desfavorável nesta página (2)' }).click();
  return page.getByRole('dialog');
}

test('a banca vê número, sentido e causas, sem CPF', async ({ page }) => {
  await abrir(page);
  const tabela = page.getByRole('table');
  await expect(tabela.getByText('2027000002')).toBeVisible();
  await expect(tabela.getByText('Redação abaixo de 400 pontos').first()).toBeVisible();
  await expect(tabela).not.toContainText(/CPF|\d{3}\.\d{3}\.\d{3}-\d{2}|\*{3}\./);
});

test('sem o número, cada inscrição é identificada e a tela diz que ele falta', async ({ page }) => {
  await mockarParecerDaClassificacao(page, 'sem-numero');
  await page.goto(URL);
  const tabela = page.getByRole('table');
  await expect(tabela.getByText('sem número, código 0000E1')).toBeVisible();
  await expect(
    tabela.getByRole('button', {
      name: 'Dar parecer na inscrição sem número, código 0000E1',
    }),
  ).toBeVisible();
});

test('a quem a API recusa a lista, a tela explica que não há acesso', async ({ page }) => {
  await mockarParecerDaClassificacao(page, 'recusado');
  await page.goto(URL);
  await expect(
    page.getByText('Você não tem acesso ao parecer da classificação desta banca.').first(),
  ).toBeVisible();
});

test('o parecer desfavorável em conjunto envia motivo, itens e texto', async ({ page }) => {
  const { envios } = await abrir(page);
  const dialogo = await abrirDesfavoravelDaPagina(page);
  await dialogo.getByLabel('Motivo').selectOption(MOTIVO_DESFAVORAVEL);
  const itens = dialogo.getByRole('textbox', { name: 'Itens do edital descumpridos (opcional)' });
  await itens.fill('3.8');
  await itens.press('Enter');
  await dialogo.getByLabel('Texto complementar').fill('Redação abaixo do mínimo.');
  await dialogo
    .getByRole('button', { name: 'Registrar parecer desfavorável em 2 inscrições' })
    .click();

  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0].corpo).toEqual({
    calculoId: CALCULO,
    motivoId: MOTIVO_DESFAVORAVEL,
    inscricaoIds: INSCRICOES_ELIMINADAS,
    itensDescumpridos: ['3.8'],
    textoComplementar: 'Redação abaixo do mínimo.',
  });
  expect(envios[0].chave).toBeTruthy();
  await expect(page.getByText('2 pareceres registrados.').first()).toBeVisible();
});

test('o motivo não vem escolhido e o parecer individual envia a inscrição', async ({ page }) => {
  const { envios } = await abrir(page);
  await page.getByRole('button', { name: 'Dar parecer na inscrição 2027000001' }).click();
  const dialogo = page.getByRole('dialog');
  const motivo = dialogo.getByLabel('Motivo');
  await expect(motivo).toHaveValue('');
  const registrar = dialogo.getByRole('button', { name: 'Registrar parecer favorável' });
  await expect(registrar).toHaveAttribute('aria-disabled', 'true');
  const valor = '00000000-0000-4000-8000-0000000000d1';
  await motivo.selectOption(valor);
  await registrar.click();
  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0].corpo).toEqual({
    calculoId: CALCULO,
    motivoId: valor,
    inscricaoIds: ['00000000-0000-4000-8000-0000000000e0'],
  });
  await expect(page.getByText('1 parecer registrado.').first()).toBeVisible();
});

test('o cálculo refeito explica a recusa e atualiza a situação', async ({ page }) => {
  const simulacao = await abrir(page);
  const codigo = 'uniplus.selecao.classificacao.calculo_substituido';
  simulacao.recusa = problema(409, codigo, 'Cálculo substituído');
  const dialogo = await abrirDesfavoravelDaPagina(page);
  await dialogo.getByLabel('Motivo').selectOption(MOTIVO_DESFAVORAVEL);
  simulacao.calculoRefeito = true;
  await dialogo
    .getByRole('button', { name: 'Registrar parecer desfavorável em 2 inscrições' })
    .click();
  await expect(
    dialogo.getByText('A classificação foi calculada de novo.', { exact: false }),
  ).toBeVisible();
  await expect.poll(() => simulacao.leiturasDaSituacao).toBeGreaterThan(1);
});

test('a recusa dos itens fica associada ao campo', async ({ page }) => {
  const simulacao = await abrir(page);
  const codigo = 'uniplus.validacao.tamanho';
  const mensagem = 'O item do edital na posição 1 deve ter no máximo 20 caracteres.';
  simulacao.recusa = problema(422, codigo, 'Itens inválidos', [
    { code: codigo, message: mensagem, field: 'itensDescumpridos[0]' },
  ]);
  const dialogo = await abrirDesfavoravelDaPagina(page);
  await dialogo.getByLabel('Motivo').selectOption(MOTIVO_DESFAVORAVEL);
  await dialogo
    .getByRole('button', { name: 'Registrar parecer desfavorável em 2 inscrições' })
    .click();
  const itens = dialogo.getByRole('textbox', { name: 'Itens do edital descumpridos (opcional)' });
  await expect(itens).toHaveAttribute('aria-invalid', 'true');
  await expect(itens).toHaveAccessibleDescription(/no máximo 20 caracteres/);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
});

test('o diálogo abre e fecha pelo teclado e devolve o foco', async ({ page }) => {
  await abrir(page);
  const botao = page.getByRole('button', { name: 'Dar parecer na inscrição 2027000001' });
  await botao.focus();
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(botao).toBeFocused();
});

test('a banca lê o parecer pelo teclado, fecha com Esc e o foco volta ao botão', async ({
  page,
}) => {
  const { simulacao, botao, dialogo } = await abrirComParecer(page);
  expect(simulacao.leiturasDoParecer).toBe(0);

  await botao.focus();
  await page.keyboard.press('Enter');
  const [primeira, segunda] = LINHAS_DO_PARECER;
  const texto = dialogo.getByText(primeira);
  await expect(texto).toBeVisible();
  const acima = await texto.evaluate(medirTrecho, primeira);
  const abaixo = await texto.evaluate(medirTrecho, segunda);
  expect(abaixo.top).toBeGreaterThanOrEqual(acima.bottom);
  await expect(dialogo.getByText('Redação abaixo de 400 pontos').first()).toBeVisible();
  const valorDaEdicaoUsada = dialogo
    .getByRole('term')
    .filter({ hasText: 'Edição usada' })
    .locator('xpath=following-sibling::dd[1]');
  await expect(valorDaEdicaoUsada).toHaveText('Não');
  expect((await runAxeWcagAA(page)).violations).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(botao).toBeFocused();
  expect(simulacao.leiturasDoParecer).toBe(1);
});

test('a banca confere modalidade e nota de uma inscrição sem parecer pelo teclado', async ({
  page,
}) => {
  await instalarPreferencia(page, 'contrast');
  const simulacao = await mockarParecerDaClassificacao(page);
  await page.goto(URL);
  const botao = page.getByRole('button', { name: 'Ver os dados da inscrição 2027000001' });
  await expect(botao).toBeVisible();
  expect(simulacao.leiturasDoParecer).toBe(0);

  await botao.focus();
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog', { name: 'Dados e parecer da inscrição 2027000001' });
  await expect(dialogo.getByText('Esta inscrição não tem parecer.')).toBeVisible();
  await expect(dialogo.getByText('Ampla concorrência').first()).toBeVisible();
  await expect(dialogo.getByText('620,75').first()).toBeVisible();

  await page.setViewportSize({ width: 320, height: 720 });
  await expectSemRolagemLateral(dialogo.locator('.uni-dialog__body'));
  expect((await runAxeWcagAA(page)).violations).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(botao).toBeFocused();
});

test('com parecer dado, os cursos, o botão e a leitura cabem em 320 px', async ({ page }) => {
  await instalarPreferencia(page, 'contrast');
  const { botao, dialogo } = await abrirComParecer(page);
  await page.setViewportSize({ width: 320, height: 720 });
  const lista = page.getByRole('region', { name: 'Pareceres das inscrições' });
  await expect(lista.getByText('Desempate: Maior nota em área (Redação)')).toBeVisible();
  await expect(lista.getByText('Empate sem critério nº 3')).toBeVisible();
  await expect(lista.getByText('2ª opção: Química')).toBeVisible();
  await expect(botao).toBeVisible();
  await assertReflowContract(page);
  await expectSemRolagemLateral(lista);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);

  await botao.click();
  await expect(dialogo.getByText(LINHAS_DO_PARECER[0])).toBeVisible();
  await assertReflowContract(page);
  await expectSemRolagemLateral(dialogo.locator('.uni-dialog__body'));
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
});

test('tela e diálogo atendem WCAG AA e refluxo a 320 px', async ({ page }) => {
  await instalarPreferencia(page, 'contrast');
  await abrir(page);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await page.setViewportSize({ width: 320, height: 720 });
  await assertReflowContract(page);
  await abrirDesfavoravelDaPagina(page);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
});

test('o cálculo parado num empate orienta a banca e mantém os botões indisponíveis', async ({
  page,
}) => {
  await mockarParecerDaClassificacaoInterrompido(page);
  await page.goto(URL);
  const aviso = page.getByRole('alert').filter({ hasText: 'Este cálculo não aceita parecer' });
  await expect(aviso).toContainText(
    'Há 1 curso(s) com empate sem decisão na última vaga e 3 vaga(s) não calculada(s).',
  );
  await expect(aviso).toContainText(
    'Nenhum parecer pode ser registrado neste cálculo. As pessoas empatadas que a sua banca avalia aparecem na lista com «Empate sem critério». O parecer só poderá ser dado quando houver um novo cálculo que chegue ao fim.',
  );
  await expect(aviso).not.toContainText(/Marlene|Helena|2027-/);
  const tabela = page.getByRole('table');
  await expect(tabela.getByText('Marlene Fictícia')).toBeVisible();
  await expect(tabela.getByText('Helena Fictícia')).toBeVisible();
  await expect(tabela.getByText('Empate sem critério nº 1')).toHaveCount(2);
  for (const nome of [
    'Dar parecer na inscrição 2027000010',
    'Dar parecer na inscrição 2027000011',
    'Parecer favorável nesta página (2)',
  ]) {
    const acao = page.getByRole('button', { name: nome });
    await expect(acao).toHaveAttribute('aria-disabled', 'true');
    await expect(acao).toHaveAttribute('aria-describedby', 'calculo-sem-parecer');
  }
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
});

test('depois de registrar um parecer, a página seguinte só anuncia o carregamento', async ({
  page,
}) => {
  const simulacao = await mockarParecerDaClassificacaoComProximaPagina(page);
  await page.goto(URL);
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'Dar parecer na inscrição 2027000001' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Motivo').selectOption('00000000-0000-4000-8000-0000000000d1');
  await dialogo.getByRole('button', { name: 'Registrar parecer favorável' }).click();
  await expect.poll(() => simulacao.envios.length).toBe(1);
  const anunciada = page.locator('#estado-da-lista-de-pareceres');
  await expect(anunciada).toHaveText('1 parecer registrado.');
  let liberar!: () => void;
  const presa = new Promise<void>((resolve) => {
    liberar = resolve;
  });
  await page.route(/pareceres-da-classificacao\?[^#]*cursor=/, async (route) => {
    await presa;
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Próximo' }).click();
  await expect(anunciada).toHaveText('Carregando inscrições');
  liberar();
  await expect(anunciada).toHaveText('');
  await expect(anunciada).not.toContainText('parecer registrado');
});
