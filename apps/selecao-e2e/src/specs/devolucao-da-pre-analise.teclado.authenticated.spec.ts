import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  BANCA_DA_PRIMEIRA,
  BANCA_DA_SEGUNDA,
  MOTIVO_NAO_CONCLUIDA,
  MOTIVO_PRAZO_VENCIDO,
  ServidorDaDevolucaoDaPreAnalise,
} from '../support/api-da-devolucao-da-pre-analise';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia } from '../support/tema';
import { abrirCadastro } from '../support/tela-do-parecer-dos-documentos';

const JUSTIFICATIVA = 'Rever o contracheque.';
const SEM_RESPOSTA = 'Não sabemos se a pré-análise foi devolvida.';

async function teclarEm(page: Page, destino: Locator): Promise<void> {
  await tabularAte(page, destino);
  await expect(destino).toBeFocused();
  await page.keyboard.press('Enter');
}

async function lerPreAnalises(page: Page, servidor = new ServidorDaDevolucaoDaPreAnalise()) {
  await abrirCadastro(page, servidor);
  const secao = page.getByRole('region', { name: 'Pré-análises da pessoa candidata' });
  await teclarEm(page, secao.getByRole('button', { name: 'Ver pré-análises' }));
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
  test('a presidência devolve só pelo teclado, avisada do que a pessoa não poderá enviar', async ({
    page,
  }) => {
    const { servidor, secao } = await lerPreAnalises(page);
    const { dialogo, campo, confirmar } = await abrirDevolucao(page, secao);
    await expect(dialogo).toHaveAccessibleDescription(
      /não poderá enviar de novo o formulário Habilitação .*02\/02\/2027, 23:59/,
    );
    await expect(dialogo).toHaveAccessibleDescription(new RegExp(BANCA_DA_PRIMEIRA));

    await teclarEm(page, confirmar);
    await expect(campo).toBeFocused();
    await expect(campo).toHaveAccessibleDescription(/Escreva a justificativa\./);
    await page.keyboard.type(JUSTIFICATIVA);
    await teclarEm(page, confirmar);

    await expect(dialogo).toBeHidden();
    await expect(
      page.locator('[tabindex="-1"]:focus', { hasText: 'Pré-análise devolvida.' }),
    ).toBeVisible();
    await expect(
      preAnalise(secao, BANCA_DA_PRIMEIRA).getByText(MOTIVO_NAO_CONCLUIDA),
    ).toBeVisible();
    const [envio] = servidor.pedidos('POST', '/devolucoes');
    expect(envio.corpo).toEqual({ justificativa: JUSTIFICATIVA });
    expect(envio.cabecalhos['if-match']).toBe('"7"');
    expect(servidor.pedidos('GET', '/pre-analises')).toHaveLength(2);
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
    const { secao } = await lerPreAnalises(page);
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
    expect(registrado).not.toContain('Pessoa Candidata');
    expect(registrado).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/);
  });
});
