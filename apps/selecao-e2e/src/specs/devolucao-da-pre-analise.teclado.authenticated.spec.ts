import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { ID_DO_PRIMEIRO } from '../fixtures/parecer-dos-documentos';
import {
  BANCA_DA_PRIMEIRA,
  BANCA_DA_SEGUNDA,
  MOTIVO_NAO_CONCLUIDA,
  MOTIVO_PRAZO_VENCIDO,
  ServidorDaDevolucaoDaPreAnalise,
  type DeliberacaoDaBanca,
} from '../support/api-da-devolucao-da-pre-analise';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia } from '../support/tema';

const JUSTIFICATIVA = 'Rever o contracheque.';
const SEM_RESPOSTA = 'Não sabemos se a pré-análise foi devolvida.';
const SEM_O_NOME = 'O nome da pessoa candidata não fica guardado quando a página é recarregada';
const PESSOA = 'Pessoa Candidata 1';
const DA_INSCRICAO = 'da inscrição 2027000001';
const BANCAS: readonly DeliberacaoDaBanca[] = ['por uma só pessoa', 'por votação'];

async function teclarEm(page: Page, destino: Locator): Promise<void> {
  await tabularAte(page, destino);
  await expect(destino).toBeFocused();
  await page.keyboard.press('Enter');
}

async function abrirLista(page: Page, servidor: ServidorDaDevolucaoDaPreAnalise) {
  await servidor.instalar(page);
  await page.goto(servidor.urlDaLista);
  const link = page.getByRole('link', { name: new RegExp(`^Ver pré-análises ${DA_INSCRICAO}`) });
  await expect(link).toBeVisible();
  return link;
}

async function lerPreAnalises(page: Page, servidor = new ServidorDaDevolucaoDaPreAnalise()) {
  await teclarEm(page, await abrirLista(page, servidor));
  const secao = page.getByRole('main');
  await expect(secao.getByText('2 pré-análises encontradas.')).toBeVisible();
  return { servidor, secao };
}

function preAnalise(secao: Locator, banca: string): Locator {
  return secao.getByRole('article', { name: banca });
}

async function abrirDevolucao(page: Page, secao: Locator) {
  const botao = secao.getByRole('button', { name: `Devolver pré-análise: ${BANCA_DA_PRIMEIRA}` });
  await teclarEm(page, botao);
  const dialogo = page.getByRole('dialog', { name: 'Devolver pré-análise' });
  await expect(dialogo).toBeVisible();
  return {
    dialogo,
    campo: dialogo.getByRole('textbox', { name: 'Justificativa' }),
    confirmar: dialogo.getByRole('button', { name: 'Confirmar devolução' }),
  };
}

async function escreverEConfirmar(page: Page, campo: Locator, confirmar: Locator) {
  await tabularAte(page, campo);
  await page.keyboard.type(JUSTIFICATIVA);
  await teclarEm(page, confirmar);
}

test.describe('Análise documental: devolução da pré-análise', () => {
  for (const banca of BANCAS) {
    test(`na banca que decide ${banca}, a presidência parte da lista e devolve pelo teclado`, async ({
      page,
    }) => {
      const servidorDaBanca = new ServidorDaDevolucaoDaPreAnalise(banca);
      const { servidor, secao } = await lerPreAnalises(page, servidorDaBanca);
      await expect(secao.getByText(`Cadastro ${DA_INSCRICAO}, ${PESSOA}`)).toBeVisible();
      const { dialogo, campo, confirmar } = await abrirDevolucao(page, secao);
      await expect(dialogo).toHaveAccessibleDescription(
        /não poderá enviar de novo o formulário Habilitação .*02\/02\/2099, 23:59/,
      );
      await expect(dialogo).toHaveAccessibleDescription(new RegExp(BANCA_DA_PRIMEIRA));

      await teclarEm(page, confirmar);
      await expect(campo).toBeFocused();
      await expect(campo).toHaveAccessibleDescription(/Escreva a justificativa\./);
      await page.keyboard.type(JUSTIFICATIVA);
      await teclarEm(page, confirmar);

      await expect(dialogo).toBeHidden();
      await expect(secao.locator('ui-alert', { hasText: 'Pré-análise devolvida.' })).toBeVisible();
      await expect(secao.getByRole('button', { name: 'Atualizar pré-análises' })).toBeFocused();
      await expect(
        preAnalise(secao, BANCA_DA_PRIMEIRA).getByText(MOTIVO_NAO_CONCLUIDA),
      ).toBeVisible();
      const [envio] = servidor.pedidos('POST', '/devolucoes');
      expect(envio.corpo).toEqual({ justificativa: JUSTIFICATIVA });
      expect(envio.cabecalhos['if-match']).toBe('"7"');
      expect(servidor.pedidos('GET', '/pre-analises')).toHaveLength(2);
      expect(servidor.pedidos('GET', `/avaliacoes/${ID_DO_PRIMEIRO}`)).toEqual([]);
    });
  }

  test('durante o envio o cadastro não abre, e as pré-análises abrem', async ({ page }) => {
    const servidor = new ServidorDaDevolucaoDaPreAnalise();
    await abrirLista(page, servidor);
    const abrir = new RegExp(`^Abrir o cadastro ${DA_INSCRICAO}`);
    await teclarEm(page, page.getByRole('link', { name: abrir }));
    const principal = page.getByRole('main');
    await expect(principal.getByText(/pode começar em 03\/02\/2099/)).toBeVisible();

    await page.goBack();
    const ver = new RegExp(`^Ver pré-análises ${DA_INSCRICAO}`);
    await page.getByRole('link', { name: ver }).click();

    await expect(principal.getByText('2 pré-análises encontradas.')).toBeVisible();
  });

  test('ao recarregar, o nome sai da tela, e o navegador nunca o guardou', async ({ page }) => {
    const { secao } = await lerPreAnalises(page);
    await expect(secao.getByText(`Cadastro ${DA_INSCRICAO}, ${PESSOA}`)).toBeVisible();
    expect(decodeURIComponent(page.url())).not.toContain(PESSOA);
    const guardado = await page.evaluate(() =>
      JSON.stringify([history.state, { ...localStorage }, { ...sessionStorage }]),
    );
    expect(guardado).not.toContain(PESSOA);

    await page.reload();

    await expect(secao.getByText('2 pré-análises encontradas.')).toBeVisible();
    await expect(secao.getByText(SEM_O_NOME)).toBeVisible();
    await expect(secao.getByText(PESSOA)).toHaveCount(0);
    await expect(secao.locator('ui-alert')).toHaveCount(0);
  });

  test('mostra o motivo de não devolver, inclusive do prazo que vence durante o uso', async ({
    page,
  }) => {
    const servidor = new ServidorDaDevolucaoDaPreAnalise();
    servidor.prazoVenceAntesDaDevolucao = true;
    const { secao } = await lerPreAnalises(page, servidor);
    const segunda = preAnalise(secao, BANCA_DA_SEGUNDA);
    await expect(segunda.getByText(MOTIVO_NAO_CONCLUIDA)).toBeVisible();
    await expect(segunda.getByRole('button')).toHaveCount(0);

    const { dialogo, campo, confirmar } = await abrirDevolucao(page, secao);
    await escreverEConfirmar(page, campo, confirmar);

    await expect(confirmar).toHaveAccessibleDescription(MOTIVO_PRAZO_VENCIDO);
    await expect(confirmar).toHaveAttribute('aria-disabled', 'true');
    await expect(dialogo.locator('[data-recusa-geral]')).toBeFocused();
    await expect(dialogo.locator('[data-recusa-geral]')).toContainText(MOTIVO_PRAZO_VENCIDO);
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(preAnalise(secao, BANCA_DA_PRIMEIRA).getByRole('button')).toHaveCount(0);
    await expect(secao.getByRole('button', { name: 'Atualizar pré-análises' })).toBeFocused();
  });

  test('com a rede caída, repete o mesmo envio e grava uma só vez', async ({ page }) => {
    const servidor = new ServidorDaDevolucaoDaPreAnalise();
    servidor.perdeAPrimeiraResposta = true;
    const { secao } = await lerPreAnalises(page, servidor);
    const { dialogo, campo, confirmar } = await abrirDevolucao(page, secao);
    await escreverEConfirmar(page, campo, confirmar);

    await expect(dialogo.getByText(SEM_RESPOSTA)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();

    servidor.listaForaDoAr = true;
    const atualizar = secao.getByRole('button', { name: 'Atualizar pré-análises' });
    await tabularAte(page, atualizar, 'Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(secao.getByText('Não foi possível carregar as pré-análises')).toBeVisible();
    await expect(secao.getByRole('article')).toHaveCount(0);
    await expect(
      secao.getByText(`${BANCA_DA_PRIMEIRA}: a devolução ficou sem confirmação.`),
    ).toBeVisible();

    servidor.listaForaDoAr = false;
    const repetir = `Repetir devolução: ${BANCA_DA_PRIMEIRA}`;
    await teclarEm(page, secao.getByRole('button', { name: repetir }));
    await teclarEm(page, dialogo.getByRole('button', { name: 'Repetir devolução' }));

    await expect(dialogo).toBeHidden();
    expect(servidor.chavesRecebidas).toHaveLength(2);
    const [chave, chaveRepetida] = servidor.chavesRecebidas;
    expect(chave).toBeTruthy();
    expect(chaveRepetida).toBe(chave);
    expect(servidor.versoesRecebidas).toEqual(['"7"', '"7"']);
    expect(servidor.gravacoes).toBe(1);
  });

  test('cabe em 320 px no alto contraste, sem violação e sem dado no console', async ({ page }) => {
    const mensagens: string[] = [];
    page.on('console', (mensagem) => mensagens.push(mensagem.text()));
    await page.setViewportSize({ width: 320, height: 720 });
    await instalarPreferencia(page, 'contrast');
    const link = await abrirLista(page, new ServidorDaDevolucaoDaPreAnalise());
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    expect(await transbordo(page)).toBe(false);
    await teclarEm(page, link);
    const secao = page.getByRole('main');
    await expect(secao.getByText('2 pré-análises encontradas.')).toBeVisible();
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    expect(await transbordo(page)).toBe(false);

    const { dialogo, campo, confirmar } = await abrirDevolucao(page, secao);
    await tabularAte(page, campo);
    await page.keyboard.type(JUSTIFICATIVA);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    expect(await transbordo(page)).toBe(false);

    await teclarEm(page, confirmar);
    await expect(dialogo).toBeHidden();
    const registrado = mensagens.join('\n');
    expect(registrado).not.toContain(JUSTIFICATIVA);
    expect(registrado).not.toContain(PESSOA);
    expect(registrado).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/);
  });

  test('com o texto a 200%, a lista e as pré-análises não pedem rolagem lateral', async ({
    page,
  }) => {
    const link = await abrirLista(page, new ServidorDaDevolucaoDaPreAnalise());
    await ampliarPara200PorCento(page);
    await expect(link).toBeVisible();
    expect(await transbordo(page)).toBe(false);

    await teclarEm(page, link);

    await expect(page.getByRole('main').getByText('2 pré-análises encontradas.')).toBeVisible();
    expect(await transbordo(page)).toBe(false);
  });
});
