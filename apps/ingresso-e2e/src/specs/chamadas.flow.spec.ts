import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow, mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  ENDERECO_DA_FASE,
  ENDERECO_DO_DETALHE,
  PRORROGACOES,
  simularApiDasChamadas,
} from '../support/api-das-chamadas';
import { DOCUMENTO_DO_ATO, simularOEnvioDoAto } from '../support/api-dos-arquivos-do-ato';

const PERMISSOES_DA_CONSULTA = ['ingresso:chamadas:consultar', 'ingresso:convocacoes:consultar'];

const PERMISSOES_DE_QUEM_PUBLICA = [
  ...PERMISSOES_DA_CONSULTA,
  'ingresso:chamadas:publicar',
  'ingresso:dados-identificadores:consultar',
  'ingresso:dados-sensiveis:consultar',
  'selecao:documentos-da-fase:publicar',
];

const inscricao = (page: Page, numero: string) => page.getByRole('cell', { name: numero });
const proximo = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Páginas de convocados' })
    .getByRole('button', { name: 'Próximo' });

async function preencherOAto(page: Page): Promise<void> {
  await page.getByLabel('Data do ato').fill('2027-01-29');
  await page.getByLabel('Quem assina').fill('Marina Teste');
  const principal = page.locator('ui-file-upload').first().locator('input[type=file]');
  const arquivo = { name: 'edital.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') };
  await principal.setInputFiles(arquivo);
  await expect(page.getByText('Envio concluído').first()).toBeVisible();
}

async function semViolacoes(page: Page): Promise<void> {
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
}

/** Leva o foco ao alvo só com a tecla Tab. */
async function tabularAte(page: Page, alvo: Locator): Promise<void> {
  await expect(alvo).toBeVisible();
  for (let passo = 0; passo < 60; passo += 1) {
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(alvo).toBeFocused();
}

test.describe('chamadas do Ingresso', () => {
  test.beforeEach(async ({ page }) => {
    await mockPermissoesEfetivas(page, PERMISSOES_DA_CONSULTA);
    await simularApiDasChamadas(page);
  });

  test('do processo à chamada, com os convocados por páginas', async ({ page }) => {
    await page.goto('/chamadas');
    await semViolacoes(page);
    await page.getByRole('link', { name: 'PSR 2027' }).click();
    await expect(page).toHaveURL(new RegExp(`${ENDERECO_DA_FASE}$`));
    await semViolacoes(page);

    await page.getByRole('link', { name: '1ª chamada' }).click();
    await expect(page.getByRole('heading', { name: '1ª chamada', level: 1 })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Falta de energia no campus' })).toBeVisible();
    await expect(inscricao(page, '2027-000101')).toBeVisible();
    await proximo(page).click();
    await expect(inscricao(page, '2027-000102')).toBeVisible();
    await semViolacoes(page);
  });

  test('o mesmo caminho por teclado, sem perder o foco ao trocar de página', async ({ page }) => {
    await page.goto('/chamadas');
    await tabularAte(page, page.getByRole('link', { name: 'PSR 2027' }));
    await page.keyboard.press('Enter');
    await tabularAte(page, page.getByRole('link', { name: '1ª chamada' }));
    await page.keyboard.press('Enter');
    await expect(inscricao(page, '2027-000101')).toBeVisible();

    await tabularAte(page, proximo(page));
    await page.keyboard.press('Enter');

    await expect(inscricao(page, '2027-000102')).toBeVisible();
    await expect(proximo(page)).toBeFocused();
  });

  test('em 320 px não há rolagem horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    const telas = [
      ['/chamadas', page.getByRole('link', { name: 'PSR 2027' })],
      [ENDERECO_DA_FASE, page.getByRole('link', { name: '1ª chamada' })],
      [ENDERECO_DO_DETALHE, page.getByText('2027-000101')],
    ] as const;

    for (const [endereco, conteudo] of telas) {
      await page.goto(endereco);
      await expect(conteudo).toBeVisible();
      expect(await horizontalOverflow(page)).toEqual([]);
    }
  });

  test('sem consultar convocações, a chamada abre sem pedir a lista', async ({ page }) => {
    await mockPermissoesEfetivas(page, ['ingresso:chamadas:consultar']);
    const pedidos: string[] = [];
    page.on('request', (pedido) => pedidos.push(pedido.url()));

    await page.goto(ENDERECO_DO_DETALHE);

    await expect(page.getByText('Sua conta não vê a lista de convocados.')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Falta de energia no campus' })).toBeVisible();
    expect(pedidos.filter((url) => url.includes('/convocacoes'))).toEqual([]);
  });

  test('sem consultar chamadas, o menu não oferece e o endereço recusa', async ({ page }) => {
    await mockPermissoesEfetivas(page, ['selecao:processos:acompanhar']);

    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chamadas' })).toHaveCount(0);

    await page.goto('/chamadas');
    await expect(page).toHaveURL(/acesso-negado/);
  });

  test('prepara a chamada por teclado e mostra os totais, sem rolagem em 320 px', async ({
    page,
  }) => {
    await mockPermissoesEfetivas(page, [...PERMISSOES_DA_CONSULTA, 'ingresso:chamadas:publicar']);
    await page.goto(ENDERECO_DA_FASE);
    await tabularAte(page, page.getByRole('link', { name: 'Preparar chamada' }));
    await page.keyboard.press('Enter');

    await expect(page.getByRole('heading', { name: 'Totais da 2ª chamada' })).toBeVisible();
    await expect(page.getByRole('rowheader', { name: /Medicina/ })).toBeVisible();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Há análises sem banca' }),
    ).toContainText('Heteroidentificação, na etapa Entrevista');
    const semAcesso = page.getByRole('alert').filter({ hasText: 'Falta acesso para publicar' });
    await expect(semAcesso).toContainText('Publicar documentos da fase');
    await expect(semAcesso).toContainText('Consultar nome e CPF mascarado dos convocados');
    await expect(page.getByRole('button', { name: 'Publicar chamada' })).toHaveCount(0);
    await semViolacoes(page);

    const numero = page.getByLabel('Número da chamada');
    await tabularAte(page, numero);
    await numero.fill('0');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Informe um número inteiro a partir de 1.')).toBeVisible();
    await expect(numero).toBeFocused();
    await numero.fill('3');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Totais da 3ª chamada' })).toBeVisible();
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('confere os convocados de um curso por teclado, sem rolagem em 320 px', async ({ page }) => {
    await mockPermissoesEfetivas(page, [...PERMISSOES_DA_CONSULTA, 'ingresso:chamadas:publicar']);
    await page.goto(`${ENDERECO_DA_FASE}/nova`);
    const conferir = page.getByRole('button', { name: /Conferir os convocados de MED/ });
    await tabularAte(page, conferir);
    await page.keyboard.press('Enter');

    await expect(page.getByRole('heading', { name: /Convocados de MED/ })).toBeFocused();
    await expect(page.getByRole('rowheader', { name: '2027-000101' })).toBeVisible();
    await expect(page.getByText('Vaga remanejada de LB_Q — Quilombolas')).toBeVisible();
    await semViolacoes(page);
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await horizontalOverflow(page)).toEqual([]);
    await semViolacoes(page);

    await tabularAte(page, page.getByRole('button', { name: 'Fechar a lista' }));
    await page.keyboard.press('Enter');
    await expect(conferir).toBeFocused();
  });

  test('publica a chamada por teclado, confirmando o período no horário de Belém', async ({
    page,
  }) => {
    await mockPermissoesEfetivas(page, PERMISSOES_DE_QUEM_PUBLICA);
    await simularOEnvioDoAto(page);
    await page.goto(`${ENDERECO_DA_FASE}/nova`);
    await page.getByLabel('Início do envio').fill('2027-01-29T08:00');
    await page.getByLabel('Fim do envio').fill('2027-02-02T18:00');
    await preencherOAto(page);
    const aviso = page.getByRole('alert').filter({ hasText: 'Há análises sem banca' });
    await expect(aviso).toContainText('Heteroidentificação, na etapa Entrevista');
    await semViolacoes(page);
    await tabularAte(page, page.getByRole('button', { name: 'Publicar chamada' }));
    await page.keyboard.press('Enter');
    const dialogo = page.getByRole('dialog', { name: 'Publicar a chamada?' });
    await expect(dialogo.getByText('2ª chamada, com 30 convocados.')).toBeVisible();
    await semViolacoes(page);
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await horizontalOverflow(page)).toEqual([]);

    const pedido = page.waitForRequest(
      (requisicao) => requisicao.method() === 'POST' && requisicao.url().endsWith('/chamadas'),
    );
    await tabularAte(page, dialogo.getByRole('button', { name: 'Confirmar a publicação' }));
    await page.keyboard.press('Enter');

    expect((await pedido).postDataJSON()).toEqual({
      numero: 2,
      inicioDoEnvio: '2027-01-29T08:00:00-03:00',
      fimDoEnvio: '2027-02-02T18:00:00-03:00',
      resumoDaProposta: 'resumo-de-teste',
      ato: {
        numero: null,
        dataDoAto: '2027-01-29',
        assinante: 'Marina Teste',
        documentoPrincipalId: DOCUMENTO_DO_ATO,
      },
    });
    expect((await pedido).headers()['idempotency-key']).toBeTruthy();
    await expect(page).toHaveURL(new RegExp(`${ENDERECO_DO_DETALHE}$`));
    await expect(aviso).toContainText('Heteroidentificação, na etapa Entrevista');
  });

  test('sem consultar chamadas, quem publica não abre a preparação', async ({ page }) => {
    await mockPermissoesEfetivas(page, ['ingresso:chamadas:publicar']);

    await page.goto(`${ENDERECO_DA_FASE}/nova`);

    await expect(page).toHaveURL(/acesso-negado/);
  });

  test('adia o fim do envio por teclado, com o pedido no horário de Belém', async ({ page }) => {
    await page.clock.setFixedTime('2027-02-03T12:00:00Z');
    await mockPermissoesEfetivas(page, [...PERMISSOES_DA_CONSULTA, 'ingresso:chamadas:publicar']);
    await page.goto(ENDERECO_DO_DETALHE);

    await tabularAte(page, page.getByRole('button', { name: 'Adiar o fim do envio' }));
    await page.keyboard.press('Enter');
    const dialogo = page.getByRole('dialog', { name: 'Adiar o fim do envio' });
    await expect(dialogo).toBeVisible();
    await semViolacoes(page);
    await dialogo.getByLabel('Novo fim do envio').fill('2027-02-06T18:00');
    await dialogo.getByLabel('Motivo do adiamento').fill('Chuva forte no campus');
    const pedido = page.waitForRequest(
      (requisicao) => requisicao.method() === 'POST' && requisicao.url().endsWith(PRORROGACOES),
    );
    await tabularAte(page, dialogo.getByRole('button', { name: 'Adiar', exact: true }));
    await page.keyboard.press('Enter');

    expect((await pedido).postDataJSON()).toEqual({
      fimDoEnvio: '2027-02-06T18:00:00-03:00',
      motivo: 'Chuva forte no campus',
    });
    expect((await pedido).headers()['idempotency-key']).toBeTruthy();
    await expect(dialogo).toBeHidden();
    await expect(page.getByRole('cell', { name: 'Chuva forte no campus' })).toBeVisible();
  });
});
