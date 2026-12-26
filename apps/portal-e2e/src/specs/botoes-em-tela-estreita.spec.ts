import { expect, test } from '@playwright/test';
import { conferirBotaoInteiro } from '@uniplus/shared-e2e';
import { inscricaoParaDescartar } from '../support/acoes-da-inscricao-simuladas';
import { simularAceiteDoTermo } from '../support/aceite-do-termo-simulado';
import { simularAutenticacao, simularServicos } from '../support/autenticacao';
import { CONTINUAR, entrar, janela } from '../support/passos-do-aceite-do-termo';
import { simularMinhasInscricoes } from '../support/minhas-inscricoes-simuladas';
import {
  simularListaDeProcessos,
  simularProcessoCompartilhado,
} from '../support/link-das-publicacoes';

test('identifica botão cortado pelo recipiente', async ({ page }) => {
  await page.setContent(
    '<div style="width:100px;overflow:hidden"><button style="width:200px">Continuar</button></div>',
  );
  await expect(
    conferirBotaoInteiro(page.getByRole('button'), page.locator('div')),
  ).rejects.toThrow();
});

test('mantém o botão dentro do cartão em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await simularServicos(page);
  await simularAutenticacao(page);
  await simularListaDeProcessos(page);
  await simularProcessoCompartilhado(page, true);
  await page.goto('/processos?publicacoes=fora-da-pagina');
  const cartao = page.locator('ptl-processo-compartilhado .card');
  const copiar = cartao.locator('ptl-copiar-link-publicacoes button');
  await expect(copiar).toBeVisible();
  // Um texto mais longo permite conferir a quebra de linha.
  await copiar.evaluate((botao) => {
    const texto = Array.from(botao.childNodes).find((no) => no.nodeType === Node.TEXT_NODE);
    if (!texto) throw new Error('Texto visível do botão não encontrado.');
    texto.textContent = 'Salvar e continuar para o próximo passo';
  });
  await conferirBotaoInteiro(copiar, cartao);
  expect(
    await copiar.evaluate((botao) => {
      const faixa = document.createRange();
      const texto = Array.from(botao.childNodes).find((no) => no.nodeType === Node.TEXT_NODE);
      if (!texto) throw new Error('Texto visível do botão não encontrado.');
      faixa.selectNode(texto);
      return Array.from(faixa.getClientRects()).filter((retangulo) => retangulo.width > 1).length;
    }),
  ).toBeGreaterThan(1);
  await copiar.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(copiar).toBeFocused();
  await expect(copiar).toHaveCSS('outline-style', /^(?!none)/);
});

test('mantém o botão de descarte dentro do diálogo em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await simularAceiteDoTermo(page);
  await simularMinhasInscricoes(page, [inscricaoParaDescartar()]);
  await entrar(page);
  await janela(page).getByRole('button', { name: CONTINUAR }).click();
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await page.getByRole('button', { name: 'Descartar rascunho' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Descartar rascunho' });
  const descartar = dialogo.getByRole('button', { name: 'Descartar rascunho' });
  await descartar.scrollIntoViewIfNeeded();
  await conferirBotaoInteiro(descartar, dialogo.locator('.uni-dialog__panel'));
  expect(
    await descartar.locator('span').evaluate((rotulo) => {
      const faixa = document.createRange();
      faixa.selectNodeContents(rotulo);
      return faixa.getClientRects().length;
    }),
  ).toBeGreaterThan(1);
});
