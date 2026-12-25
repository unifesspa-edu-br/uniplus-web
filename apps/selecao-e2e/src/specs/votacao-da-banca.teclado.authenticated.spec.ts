import { expect, test, type Locator, type Page } from '@playwright/test';
import { MOTIVO_DESFAVORAVEL, cadastroEmVotacao } from '../fixtures/votacao-da-banca';
import { CPF_REVELADO, ServidorDaVotacao } from '../support/api-da-votacao';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  abrirListaDaVotacao,
  abrirParecerComFotos,
  abrirVotacao,
  botaoDeEncerrar,
  campoDaJustificativa,
  campoDaObservacao,
  campoEmConsulta,
  campoDoMotivoFinal,
  confirmacaoDoEncerramento,
  esperarVotacao,
  opcaoDoItem,
  opcaoDoSentido,
} from '../support/tela-da-votacao';

async function teclarEm(page: Page, destino: Locator, tecla = 'Enter'): Promise<void> {
  await tabularAte(page, destino);
  await expect(destino).toBeFocused();
  await page.keyboard.press(tecla);
}

function temIndicacaoDeFoco(destino: Locator): Promise<boolean> {
  return destino.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return estilo.outlineStyle !== 'none' || estilo.boxShadow !== 'none';
  });
}

test.describe('Votação da banca: uso só pelo teclado', () => {
  test('abre o cadastro, vota, encerra e registra o parecer', async ({ page }) => {
    const servidor = await abrirListaDaVotacao(page, new ServidorDaVotacao({ presidencia: true }));
    await teclarEm(
      page,
      page.getByRole('link', { name: /^Abrir o cadastro da inscrição 2027000001,/ }),
    );
    await esperarVotacao(page);

    await teclarEm(page, opcaoDoSentido(page, 'Favorável'), 'Space');
    await teclarEm(page, opcaoDoItem(page, 'Atendido'), 'Space');
    await tabularAte(page, campoDaObservacao(page));
    await page.keyboard.type('Conferido na sessão.');
    await teclarEm(page, page.getByRole('button', { name: 'Registrar voto' }));
    await teclarEm(page, botaoDeEncerrar(page));
    await teclarEm(
      page,
      confirmacaoDoEncerramento(page).getByRole('button', { name: 'Encerrar', exact: true }),
    );

    await tabularAte(page, campoDoMotivoFinal(page));
    await campoDoMotivoFinal(page).selectOption({ label: MOTIVO_DESFAVORAVEL });
    await tabularAte(page, campoDaJustificativa(page));
    await page.keyboard.type('Aspectos observados na sessão.');
    await teclarEm(page, page.getByRole('button', { name: 'Registrar parecer' }));

    await expect(page.locator('ui-alert').getByText('Parecer registrado.')).toBeVisible();
    expect(servidor.pedidos('POST', '/pareceres-da-votacao')).toHaveLength(1);
  });

  test('mostra e oculta o CPF da pessoa candidata', async ({ page }) => {
    const cadastro = { ...cadastroEmVotacao(), podeRevelarCpf: true };
    const servidor = await abrirVotacao(page, new ServidorDaVotacao({ cadastro }));
    expect(servidor.pedidos('POST', '/cpf/revelacao')).toEqual([]);

    await teclarEm(page, page.getByRole('button', { name: 'Mostrar CPF' }));
    await expect(campoEmConsulta(page, 'CPF')).toContainText(CPF_REVELADO.valor);
    await expect(page.locator('sel-cpf-pela-banca ui-regiao-de-aviso')).toHaveText(
      `CPF: ${CPF_REVELADO.valor}`,
    );

    await expect(page.getByRole('button', { name: 'Ocultar CPF' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(campoEmConsulta(page, 'CPF')).not.toContainText(CPF_REVELADO.valor);
    expect(servidor.pedidos('POST', '/cpf/revelacao')).toHaveLength(1);
  });

  test('amplia uma foto e volta a ela', async ({ page }) => {
    await abrirParecerComFotos(page);
    const primeira = page.getByRole('button', { name: /^Ampliar\. Foto 1 de 3/ });

    await teclarEm(page, primeira);
    const ampliada = page.getByRole('dialog', { name: 'Foto ampliada' });
    await expect(ampliada.getByRole('img', { name: /^Foto 1 de 3/ })).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(ampliada).toBeHidden();
    await expect(primeira).toBeFocused();
  });

  test('o foco é visível e volta ao botão quando a confirmação é fechada', async ({ page }) => {
    const servidor = new ServidorDaVotacao({ presidencia: true });
    await abrirVotacao(page, servidor);
    await teclarEm(page, opcaoDoSentido(page, 'Favorável'), 'Space');
    await teclarEm(page, opcaoDoItem(page, 'Atendido'), 'Space');
    await tabularAte(page, campoDaObservacao(page));
    await page.keyboard.type('Conferido na sessão.');
    await teclarEm(page, page.getByRole('button', { name: 'Registrar voto' }));
    await tabularAte(page, botaoDeEncerrar(page));
    expect(await temIndicacaoDeFoco(botaoDeEncerrar(page))).toBe(true);

    await page.keyboard.press('Enter');
    await expect(confirmacaoDoEncerramento(page)).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(confirmacaoDoEncerramento(page)).toBeHidden();
    await expect(botaoDeEncerrar(page)).toBeFocused();
    expect(servidor.pedidos('POST', '/encerramentos')).toEqual([]);
  });
});
