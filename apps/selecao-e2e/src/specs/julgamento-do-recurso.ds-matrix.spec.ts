import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { API, DETALHE, LISTA, ServidorDoJulgamento } from '../support/api-do-julgamento-de-recurso';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

async function abrir(page: Page, servidor: ServidorDoJulgamento): Promise<void> {
  await servidor.instalar(page);
  await page.goto(LISTA);
  await page.getByRole('link', { name: 'Inscrição 12345' }).click();
  await expect(page.getByRole('heading', { name: 'Conteúdo do recurso' })).toBeVisible();
}

async function propor(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Registrar proposta' }).click();
  await expect(page.getByText('Votos necessários')).toBeVisible();
}

async function votar(page: Page, sentido: 'Favorável' | 'Desfavorável'): Promise<void> {
  // O input fica sob o desenho da opção: a pessoa clica no rótulo.
  await page
    .locator('sel-voto label.radio')
    .filter({ hasText: new RegExp(`^\\s*${sentido}\\s*$`) })
    .click();
  await expect(page.getByRole('radio', { name: sentido, exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Registrar voto' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(page.getByText('Meu voto')).toBeVisible();
}

async function encerrar(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Encerrar votação' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar votação' }).click();
  await expect(page.getByText('Placar', { exact: true })).toBeVisible();
}

async function chegarComTab(page: Page, destino: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    if (await destino.evaluate((elemento) => elemento === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Não foi possível alcançar o controle pelo teclado.');
}

test.describe('Julgamento do recurso — matriz DS', () => {
  test.beforeEach(async ({ page }, info) => {
    await instalarPreferencia(page, temaDoProject(info.project.name));
  });

  test('lê, propõe, vota, encerra e registra a decisão', async ({ page }) => {
    const servidor = new ServidorDoJulgamento();
    await abrir(page, servidor);
    await expect(page.getByText('Peço a conferência da nota informada.')).toBeVisible();
    await propor(page);
    servidor.votosDeOutrasPessoas.push('DESFAVORAVEL');
    await votar(page, 'Desfavorável');
    await encerrar(page);
    await page.getByLabel('Motivo', { exact: true }).selectOption('motivo');
    await page.getByLabel('Justificativa', { exact: true }).fill('A nota foi conferida.');
    const item = page.getByLabel('Item do edital');
    await item.fill('3.1 a)');
    await page.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(page.getByText('Acrescente o item digitado ou apague o campo.')).toBeVisible();
    await expect(item).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(servidor.pedidos).toHaveLength(3);
    await page.getByRole('button', { name: 'Acrescentar item' }).click();
    await item.fill('3.1 A)');
    await page.getByRole('button', { name: 'Acrescentar item' }).click();
    await expect(page.getByText('«3.1 A)» já está na lista. Apague a repetição.')).toBeVisible();
    await expect(item).toHaveValue('3.1 A)');
    await item.clear();
    await page.getByRole('button', { name: 'Registrar decisão' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirmar decisão' }).click();
    await expect(page.getByRole('heading', { name: 'Decisão do recurso' })).toBeVisible();
    await expect(page.getByText('A nota foi conferida.')).toBeVisible();
    await expect(page.getByText('3.1 a)', { exact: true })).toBeVisible();
    expect(servidor.pedidos.map((pedido) => pedido.caminho)).toEqual([
      `${API}/${servidor.detalheId}/propostas`,
      `${API}/${servidor.detalheId}/propostas/proposta-1/votos`,
      `${API}/${servidor.detalheId}/propostas/proposta-1/encerramento`,
      `${API}/${servidor.detalheId}/decisao`,
    ]);
    expect(servidor.pedidos.every((pedido) => !!pedido.chave)).toBe(true);
    expect(servidor.pedidos[0].corpo).toEqual({});
    expect(servidor.pedidos[1].corpo).toEqual({ sentido: 'DESFAVORAVEL' });
    expect(servidor.pedidos[3].corpo).toEqual({
      propostaId: 'proposta-1',
      motivoId: 'motivo',
      justificativa: 'A nota foi conferida.',
      itensDoEdital: ['3.1 a)'],
    });
  });

  test('o desempate usa o voto da presidência e mostra o placar só após o encerramento', async ({
    page,
  }) => {
    const servidor = new ServidorDoJulgamento();
    await abrir(page, servidor);
    await propor(page);
    servidor.votosDeOutrasPessoas.push('FAVORAVEL');
    await votar(page, 'Desfavorável');
    await expect(page.getByText('Placar', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Resultado', { exact: true })).toHaveCount(0);
    await expect(page.locator('sel-voto')).toContainText('Meu voto');
    await encerrar(page);
    await expect(page.locator('sel-voto')).toContainText('1 favoráveis e 1 desfavoráveis');
    await expect(page.locator('sel-voto')).toContainText('Desfavorável');
  });

  test('devolve a proposta com justificativa e registra outra', async ({ page }) => {
    const servidor = new ServidorDoJulgamento();
    await abrir(page, servidor);
    await propor(page);
    await page.getByLabel('Justificativa da devolução').fill('Conferir a nota novamente.');
    await page.getByRole('button', { name: 'Devolver proposta' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Devolver proposta' }).click();
    await expect(page.getByText('Conferir a nota novamente.')).toBeVisible();
    await propor(page);
    expect(servidor.pedidos.map((pedido) => pedido.caminho)).toEqual([
      `${API}/${servidor.detalheId}/propostas`,
      `${API}/${servidor.detalheId}/propostas/proposta-1/devolucao`,
      `${API}/${servidor.detalheId}/propostas`,
    ]);
    expect(servidor.pedidos[1].corpo).toEqual({ justificativa: 'Conferir a nota novamente.' });
    expect(servidor.pedidos.every((pedido) => !!pedido.chave)).toBe(true);
    expect(servidor.proposta?.numero).toBe(2);
  });

  test('mostra o motivo quando ainda não é possível encerrar', async ({ page }) => {
    const servidor = new ServidorDoJulgamento();
    await abrir(page, servidor);
    await propor(page);
    const botao = page.getByRole('button', { name: 'Encerrar votação' });
    await expect(botao).toHaveAttribute('aria-disabled', 'true');
    await expect(botao).toHaveAttribute('aria-describedby', 'motivo-encerramento');
    await expect(page.locator('#motivo-encerramento')).toHaveText(
      'Faltam votos para encerrar a votação.',
    );
    await botao.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('sem permissão, lista e julgamento levam ao acesso negado', async ({ page }) => {
    const servidor = new ServidorDoJulgamento();
    await servidor.instalar(page, false);
    await page.goto(LISTA);
    await expect(page).toHaveURL(/\/acesso-negado$/);
    await page.goto(DETALHE);
    await expect(page).toHaveURL(/\/acesso-negado$/);
  });

  test('vota e confirma pelo teclado, sem transbordo e sem violações', async ({ page }) => {
    const servidor = new ServidorDoJulgamento();
    await page.setViewportSize({ width: 320, height: 720 });
    await abrir(page, servidor);
    await propor(page);
    const voto = page.getByRole('radio', { name: 'Favorável', exact: true });
    await chegarComTab(page, voto);
    await page.keyboard.press('ArrowRight');
    const escolhido = page.getByRole('radio', { name: 'Desfavorável', exact: true });
    await expect(escolhido).toBeFocused();
    await expect(escolhido).toBeChecked();
    // O anel de foco é desenhado na marca que cobre o campo.
    const marca = 'xpath=following-sibling::span[contains(@class, "radio__dot")]';
    await expect(escolhido.locator(marca)).not.toHaveCSS('box-shadow', 'none');
    await expect(voto.locator(marca)).toHaveCSS('box-shadow', 'none');
    await chegarComTab(page, page.getByRole('button', { name: 'Registrar voto' }));
    await page.keyboard.press('Enter');
    const confirmar = page.getByRole('dialog').getByRole('button', { name: 'Confirmar voto' });
    await chegarComTab(page, confirmar);
    await page.keyboard.press('Enter');
    await expect.poll(() => servidor.voto).toBe('DESFAVORAVEL');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Meu voto')).toBeVisible();
    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });
});
