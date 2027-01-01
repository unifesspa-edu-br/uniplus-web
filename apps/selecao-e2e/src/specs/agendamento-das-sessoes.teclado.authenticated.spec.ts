import { expect, test, type Locator, type Page } from '@playwright/test';
import { ACOES, SEM_SESSAO, SESSAO_PRESENCIAL } from '../fixtures/sessoes-da-banca';
import { abrirAgenda } from '../support/api-das-sessoes-da-banca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';

const CENARIO = { sessoes: [{ ...SESSAO_PRESENCIAL, acoes: ACOES }], semSessao: SEM_SESSAO };

async function marcarPessoa(page: Page): Promise<void> {
  const pessoa = page.getByRole('checkbox', { name: 'Marcar 20270000901' });
  await tabularAte(page, pessoa);
  await page.keyboard.press('Space');
  await expect(pessoa).toBeChecked();
}

async function abrirPeloTeclado(page: Page, botao: Locator): Promise<void> {
  await tabularAte(page, botao);
  await page.keyboard.press('Enter');
}

async function fecharEReabrir(page: Page, botao: Locator, dialogo: Locator): Promise<void> {
  await expect(dialogo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
  await expect(botao).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeVisible();
}

async function informarData(page: Page, campo: Locator, hora: string): Promise<void> {
  await tabularAte(page, campo);
  await page.keyboard.type('05052027');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type(hora);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('A');
}

async function contorno(controle: Locator): Promise<string[]> {
  return controle.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return [estilo.outlineStyle, estilo.outlineWidth, estilo.outlineColor, estilo.boxShadow];
  });
}

test('agenda pelo teclado, anuncia o erro e devolve o foco ao fechar', async ({ page }) => {
  const servidor = await abrirAgenda(page, CENARIO);
  await marcarPessoa(page);
  const botao = page.getByRole('button', { name: 'Agendar sessão' });
  await abrirPeloTeclado(page, botao);
  const dialogo = page.getByRole('dialog', { name: 'Agendar sessão' });
  await fecharEReabrir(page, botao, dialogo);
  await tabularAte(page, dialogo.getByRole('button', { name: 'Agendar sessão' }));
  await page.keyboard.press('Enter');
  const inicio = dialogo.getByLabel('Início');
  await expect(inicio).toBeFocused();
  await expect(inicio).toHaveAttribute('aria-invalid', 'true');
  await expect(inicio).toHaveAccessibleDescription(/Informe o início\./);
  await expect(inicio).toHaveAttribute('aria-describedby', /\S+/);
  expect(servidor.gravacoes).toHaveLength(0);
  await informarData(page, inicio, '0900');
  await informarData(page, dialogo.getByLabel('Término'), '0930');
  await expect(inicio).toHaveValue('2027-05-05T09:00');
  await expect(dialogo.getByLabel('Término')).toHaveValue('2027-05-05T09:30');
  await tabularAte(page, dialogo.getByRole('button', { name: 'Agendar sessão' }));
  await page.keyboard.press('Enter');
  await expect.poll(() => servidor.gravacoes.length).toBe(1);
  expect(servidor.gravacoes[0].corpo).toEqual({
    chamadaId: 'c1',
    inicio: '2027-05-05T09:00:00-03:00',
    termino: '2027-05-05T09:30:00-03:00',
    local: null,
    participantes: [{ convocacaoId: 'v5', participacaoAnteriorId: null }],
  });
});

test('inclui pelo teclado e devolve o foco ao fechar', async ({ page }) => {
  const servidor = await abrirAgenda(page, CENARIO);
  await marcarPessoa(page);
  const botao = page.getByRole('button', { name: 'Incluir pessoas' });
  await abrirPeloTeclado(page, botao);
  const dialogo = page.getByRole('dialog', { name: 'Incluir na sessão' });
  await fecharEReabrir(page, botao, dialogo);
  await tabularAte(page, dialogo.getByRole('button', { name: 'Incluir', exact: true }));
  await page.keyboard.press('Enter');
  await expect.poll(() => servidor.gravacoes.length).toBe(1);
  expect(servidor.gravacoes[0].caminho).toBe(`sessoes/${SESSAO_PRESENCIAL.id}/participantes`);
  expect(servidor.gravacoes[0].corpo).toEqual({
    participantes: [{ convocacaoId: 'v5', participacaoAnteriorId: null }],
  });
});

test('mostra foco no botão, na caixa de marcar e no campo da agenda', async ({ page }) => {
  await abrirAgenda(page, CENARIO);
  const botao = page.getByRole('button', { name: 'Agendar sessão' });
  const semFocoNoBotao = await contorno(botao);
  await tabularAte(page, botao);
  await conferirFocoVisivel(page);
  expect(await contorno(botao)).not.toEqual(semFocoNoBotao);
  const pessoa = page.getByRole('checkbox', { name: 'Marcar 20270000901' });
  const caixa = pessoa.locator('..').locator('.checkbox__box');
  const semFocoNaCaixa = await contorno(caixa);
  await tabularAte(page, pessoa, 'Shift+Tab');
  const comFocoNaCaixa = await contorno(caixa);
  expect(comFocoNaCaixa).not.toEqual(semFocoNaCaixa);
  expect(
    (comFocoNaCaixa[0] !== 'none' && comFocoNaCaixa[1] !== '0px') || comFocoNaCaixa[3] !== 'none',
  ).toBe(true);
  await page.keyboard.press('Space');
  await abrirPeloTeclado(page, botao);
  const campo = page.getByRole('dialog').getByLabel('Local');
  const semFocoNoCampo = await contorno(campo);
  await tabularAte(page, campo);
  await conferirFocoVisivel(page);
  expect(await contorno(campo)).not.toEqual(semFocoNoCampo);
});
