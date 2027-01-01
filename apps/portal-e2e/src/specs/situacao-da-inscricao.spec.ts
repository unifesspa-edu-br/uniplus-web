import { conferirCardSemCorteHorizontal } from '../support/conferencias-dos-cartoes';
import { COM_PRAZO_ABERTO, simularFormularioDaConvocacao } from '../support/convocacao-simulada';
import { inscricaoNaLista, irAoUltimoPasso } from '../support/passos-da-inscricao';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirListaSimulada,
  CABECALHOS_DA_API,
  comprovante,
  PROCESSO_SIMULADO_ID,
} from '../support/lista-de-espera-simulada';
import {
  CONVOCACAO_SIMULADA,
  inscricaoSimulada,
  motivoInformado,
  simularMinhasInscricoes,
} from '../support/minhas-inscricoes-simuladas';
import {
  abrirInscricaoParaRefluxo,
  inscricao,
  TITULOS_DAS_SECOES,
} from '../support/inscricao-para-refluxo';

const ID = inscricaoSimulada().inscricaoId;
const URL_DO_COMPROVANTE = `/inscricao/comprovante/${ID}/7`;

async function armazenamento(page: Page) {
  return page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
}

async function conferirAvisoEnviada(page: Page) {
  const aviso = page.getByRole('group', { name: 'Situação da inscrição' });
  await expect(aviso).toContainText('Inscrição enviada');
  await expect(aviso).toBeFocused();
  await expect(
    aviso.getByRole('link', { name: 'Ver o comprovante do último envio' }),
  ).toHaveAttribute('href', URL_DO_COMPROVANTE);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
}

function contarEnvios(page: Page) {
  let quantidade = 0;
  page.on('request', (pedido) => {
    if (pedido.method() === 'POST' && pedido.url().endsWith('/inscricao/envio')) quantidade++;
  });
  return () => quantidade;
}

async function voltarPeloMenu(page: Page) {
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Minhas inscrições' })
    .first()
    .click();
  await page.getByRole('button', { name: 'Corrigir dados' }).click();
  await expect(page).toHaveURL(new RegExp(`/inscricao/${PROCESSO_SIMULADO_ID}$`));
}

test('mostra o último envio após recarga e navegação interna sem enviar novamente', async ({
  page,
}) => {
  await abrirListaSimulada(page, false, true);
  const antes = await armazenamento(page);
  const envios = contarEnvios(page);
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
  await simularInicioEnviado(page);
  await page.reload();
  await conferirAvisoEnviada(page);
  await voltarPeloMenu(page);
  await conferirAvisoEnviada(page);
  expect(envios()).toBe(0);
  // A lista de inscrições guarda só a preferência de exibição, sem dado da inscrição.
  expect(await armazenamento(page)).toEqual({
    ...antes,
    local: { ...antes.local, 'uniplus.portal.inscricao-lista-visao': 'lista' },
  });
});

test('o link do envio termina no botão, e não no aviso da inscrição enviada', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await abrirInscricaoParaRefluxo(page, true);
  // Só o fragmento muda, e o navegador não recarregaria a página sozinho.
  await page.goto(`/inscricao/${PROCESSO_SIMULADO_ID}#enviar-inscricao`);
  await page.reload();
  const botao = page.getByRole('button', { name: 'Reenviar inscrição' });
  await expect(botao).toBeFocused();
  await expect(botao).toBeInViewport();
  await expect(page.getByRole('group', { name: 'Situação da inscrição' })).toContainText(
    'Inscrição enviada',
  );
});

test('avisa que o rascunho não foi enviado após o prazo', async ({ page }) => {
  await abrirListaSimulada(page, false, true);
  const antes = await armazenamento(page);
  await simularPrazoEncerrado(page);
  await page.reload();
  const aviso = page.getByRole('group', { name: 'Situação da inscrição' });
  await expect(aviso).toContainText('Inscrição não enviada');
  await expect(aviso).toContainText('O prazo de inscrições foi encerrado');
  await expect(aviso).toBeFocused();
  await expect(page.getByRole('button', { name: 'Enviar inscrição' })).toHaveCount(0);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  expect(await armazenamento(page)).toEqual(antes);
});

test('relê o envio abortado e abre o último comprovante pelo teclado', async ({ page }) => {
  await abrirListaSimulada(page, false, true);
  const antes = await armazenamento(page);
  const envios = contarEnvios(page);
  await simularEnvioAbortado(page);
  await simularComprovante(page);
  await irAoUltimoPasso(page);
  await page.getByRole('button', { name: 'Enviar inscrição' }).click();
  await conferirAvisoEnviada(page);
  await abrirComprovantePeloTeclado(page);
  await expect(page).toHaveTitle(
    `Comprovante de inscrição nº ${comprovante(false, null).inscricao.envio.numeroInscricao} — Uni+`,
  );
  expect(envios()).toBe(1);
  expect(await armazenamento(page)).toEqual(antes);
});

test('convida para a habilitação e leva ao formulário pelo teclado em tela de 320 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await abrirListaSimulada(page, false, true);
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)], [CONVOCACAO_SIMULADA]);
  await simularFormularioDaConvocacao(page, COM_PRAZO_ABERTO);
  await page.goto('/inscricao');
  const cartao = inscricaoNaLista(page, 'Processo de teste');
  await conferirConvite(cartao);
  await expect(page.locator('ptl-inscricao-lista > ui-regiao-de-aviso')).toHaveText(
    'Inscrição em Processo de teste: você foi convocado para a habilitação.',
  );
  await conferirCardSemCorteHorizontal(page, cartao, 'h2, h3, p, dt, dd, a');
  await assertReflowContract(page);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await abrirFormularioDaConvocacaoPeloTeclado(page, cartao);
});

function linkDoConvite(cartao: Locator): Locator {
  return cartao.getByRole('link', {
    name: `Preencher formulário da 1ª chamada, ${CONVOCACAO_SIMULADA.nomeDoCurso}`,
    exact: true,
  });
}

async function conferirConvite(cartao: Locator) {
  await expect(linkDoConvite(cartao)).toBeVisible();
  await expect(cartao).toContainText(
    'Você foi convocado para a habilitação. A convocação não garante a vaga.',
  );
  await expect(cartao).toContainText(
    'De 03/02/2027, 09:00 até 04/02/2027, 18:00, horário de Belém',
  );
  await expect(cartao.getByRole('alert')).toHaveCount(0);
}

async function abrirFormularioDaConvocacaoPeloTeclado(page: Page, cartao: Locator) {
  await page.getByRole('button', { name: 'Limpar', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(linkDoConvite(cartao)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(
    new RegExp(
      `/inscricao/${PROCESSO_SIMULADO_ID}/convocacoes/${CONVOCACAO_SIMULADA.id}/formularios/HABILITACAO$`,
    ),
  );
  await conferirFormularioAberto(page);
}

/** O título da página aparece mesmo quando a leitura falha: só o formulário prova que ela deu certo. */
async function conferirFormularioAberto(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Formulário da convocação');
  const formulario = page.getByRole('region', { name: 'Habilitação', exact: true });
  await expect(
    formulario.getByRole('heading', { level: 3, name: TITULOS_DAS_SECOES[0] }),
  ).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
}

async function simularPrazoEncerrado(page: Page) {
  const rascunho = inscricaoSimulada();
  await simularMinhasInscricoes(page, [
    {
      ...rascunho,
      acoes: { ...rascunho.acoes, podeContinuar: false },
      motivoDasInscricoesFechadas: motivoInformado('PERIODO_ENCERRADO'),
    },
  ]);
}

async function abrirComprovantePeloTeclado(page: Page) {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Ver o comprovante do último envio' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${URL_DO_COMPROVANTE}$`));
  await expect(page.getByRole('heading', { name: 'Comprovante de inscrição' })).toBeVisible();
}

async function simularEnvioAbortado(page: Page) {
  await page.route(/\/inscricao\/envio$/, async (rota) => {
    if (rota.request().method() === 'OPTIONS')
      return rota.fulfill({ status: 204, headers: CABECALHOS_DA_API });
    await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
    await simularInicioEnviado(page);
    return rota.abort('connectionreset');
  });
}

async function simularComprovante(page: Page) {
  await page.route(/\/inscricoes\/[^/]+\/comprovantes\/7$/, (rota) =>
    rota.fulfill({
      headers: CABECALHOS_DA_API,
      json: {
        ...comprovante(false, null),
        inscricao: { ...comprovante(false, null).inscricao, numero: 7, total: 7 },
      },
    }),
  );
}

async function simularInicioEnviado(page: Page) {
  await page.route(/\/processos-seletivos\/[^/]+\/inscricao$/, (rota) => {
    if (rota.request().method() === 'OPTIONS')
      return rota.fulfill({ status: 204, headers: CABECALHOS_DA_API });
    return rota.fulfill({ headers: CABECALHOS_DA_API, json: inscricao(true) });
  });
}
