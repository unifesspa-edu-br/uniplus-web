import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { PROCESSO_PUBLICADO_DA_MEDICINA } from '../fixtures/consulta-da-medicina';
import { instalarApiDaRecusa } from '../support/api-da-recusa-do-atendimento-e-pagamento';
import { conferirCaixaDaRecusa } from '../support/caixa-da-recusa-do-passo';
import { irAoPasso } from '../support/navega-passo';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LINHAS = [
  'Foi recusada a gravação: A taxa de inscrição. Grave novamente o passo Pagamento para concluir o restante. Confira a cobrança. (código campo)',
  'Confira o processo. (código geral)',
];

const SEM_RESPOSTA = { status: 503, title: 'O servidor não respondeu.', code: 'indisponivel' };

const RECUSA = {
  type: 'about:blank',
  traceId: '0af7651916cd43dd8448eb211c80319c',
  status: 422,
  title: 'Recusa',
  code: 'recusa',
  errors: [
    { field: 'cobra', code: 'campo', message: 'Confira a cobrança.' },
    { code: 'geral', message: 'Confira o processo.' },
  ],
};

/** O que a gravação da taxa responde; o teste troca antes de repetir o pedido. */
interface GravacaoDaTaxa {
  resposta: typeof SEM_RESPOSTA | typeof RECUSA;
}

async function responderDaTaxa(route: Route, gravacao: GravacaoDaTaxa): Promise<void> {
  if (route.request().method() !== 'PUT') return route.fallback();
  await route.fulfill({
    status: gravacao.resposta.status,
    headers: { 'access-control-allow-origin': '*' },
    contentType: 'application/problem+json',
    body: JSON.stringify(gravacao.resposta),
  });
}

/** Deixa a gravação da taxa sem resposta e troca a resposta da repetição pela recusa. */
async function deixarAGravacaoSemResposta(page: Page, info: TestInfo): Promise<void> {
  const gravacao: GravacaoDaTaxa = { resposta: SEM_RESPOSTA };
  await instalarApiDaRecusa(page);
  await page.route(/\/taxa-inscricao(\?.*)?$/, (route) => responderDaTaxa(route, gravacao));
  await instalarPreferencia(page, temaDoProject(info.project.name));
  await page.goto(`/processo-seletivo/${PROCESSO_PUBLICADO_DA_MEDICINA.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await irAoPasso(page, 'Pagamento', info);
  await page.getByRole('radio', { name: /gratuito/i }).check();
  await page.getByRole('button', { name: 'Gravar e avançar' }).click();
  await expect(page.getByRole('button', { name: 'Repetir a gravação' })).toBeVisible();
  gravacao.resposta = RECUSA;
}

test('mostra na caixa do passo a recusa da repetição, com o foco nela', async ({ page }, info) => {
  await deixarAGravacaoSemResposta(page, info);
  await page.getByRole('button', { name: 'Repetir a gravação' }).click();
  const caixa = page.locator('.step-error');

  await expect(caixa.getByRole('listitem')).toHaveText(LINHAS);
  await conferirCaixaDaRecusa(caixa);
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
});

test('repetida a partir de outro passo, a recusa não troca de passo', async ({ page }, info) => {
  await deixarAGravacaoSemResposta(page, info);
  await irAoPasso(page, 'Identificação', info);
  await page.getByRole('button', { name: 'Repetir a gravação' }).click();
  const caixa = page.locator('.step-error');

  await expect(caixa.getByRole('listitem')).toHaveText(LINHAS);
  await expect(caixa).toContainText('Passo 3 — Pagamento');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Identificação');
  await conferirCaixaDaRecusa(caixa);
});
