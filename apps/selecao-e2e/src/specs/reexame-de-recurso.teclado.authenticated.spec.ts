import { expect, test, type Page } from '@playwright/test';
import { CONTRACHEQUE_REENVIADO, IDENTIDADE_REENVIADA } from '../fixtures/reexame-de-recurso';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { temIndicacaoDeFoco, teclarEm } from '../support/tela-da-lista-da-banca';
import { documento } from '../support/tela-do-parecer-dos-documentos';
import {
  CONCLUSAO_REGISTRADA,
  abrirListaComReexame,
  botaoDeConcluir,
  esperarDocumentos,
  linkDoReexame,
  tabelaDosReexames,
  tituloDosReexames,
} from '../support/tela-do-reexame-de-recurso';

function opcao(page: Page, titulo: string, nome: 'Aceito' | 'Não aceito') {
  return documento(page, titulo).getByRole('radio', { name: nome, exact: true });
}

test.describe('Análise documental: reexame pelo teclado', () => {
  test('abre pela lista, leva o foco ao primeiro erro e conclui', async ({ page }) => {
    const servidor = await abrirListaComReexame(page);
    await teclarEm(page, linkDoReexame(page));
    await esperarDocumentos(page);

    await tabularAte(page, botaoDeConcluir(page));
    expect(await temIndicacaoDeFoco(botaoDeConcluir(page))).toBe(true);
    await page.keyboard.press('Enter');

    const primeiro = opcao(page, IDENTIDADE_REENVIADA, 'Aceito');
    await expect(primeiro).toBeFocused();
    await expect(primeiro).toHaveAttribute('aria-invalid', 'true');
    expect(servidor.pedidos('POST', '/conclusao')).toEqual([]);

    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { name: 'Aceitos (1)', exact: true })).toBeVisible();
    await expect(primeiro).toBeFocused();
    // A nova tentativa de concluir leva o foco ao documento que falta, sem enviar.
    await tabularAte(page, botaoDeConcluir(page));
    await page.keyboard.press('Enter');
    const pendente = opcao(page, CONTRACHEQUE_REENVIADO, 'Aceito');
    await expect(pendente).toBeFocused();
    expect(servidor.pedidos('POST', '/conclusao')).toEqual([]);

    await page.keyboard.press('Space');
    await expect(pendente).toBeChecked();
    await expect(page.getByRole('heading', { name: 'Aceitos (2)', exact: true })).toBeVisible();
    await expect(pendente).toBeFocused();
    await teclarEm(page, botaoDeConcluir(page));

    await expect(page.locator('div[tabindex="-1"]:focus')).toContainText(CONCLUSAO_REGISTRADA);
    expect(servidor.pedidos('POST', '/conclusao')).toHaveLength(1);
  });

  test('a atualização que volta vazia mantém o foco no botão e diz que não há reexames', async ({
    page,
  }) => {
    const servidor = await abrirListaComReexame(page);
    const atualizar = page.getByRole('button', { name: 'Atualizar reexames' });
    servidor.esvaziarALista();

    await teclarEm(page, atualizar);

    await expect(page.getByText('Não há reexames nesta banca.')).toBeVisible();
    await expect(atualizar).toBeFocused();
    await expect(tituloDosReexames(page)).toBeVisible();
    await expect(tabelaDosReexames(page)).toHaveCount(0);
    await expect(linkDoReexame(page)).toHaveCount(0);
  });

  test('a atualização recusada leva o foco ao título dos reexames', async ({ page }) => {
    const servidor = await abrirListaComReexame(page);
    const atualizar = page.getByRole('button', { name: 'Atualizar reexames' });
    servidor.recusarALista();

    await teclarEm(page, atualizar);

    await expect(tituloDosReexames(page)).toBeFocused();
    await expect(atualizar).toHaveCount(0);
    await expect(linkDoReexame(page)).toHaveCount(0);
  });
});
