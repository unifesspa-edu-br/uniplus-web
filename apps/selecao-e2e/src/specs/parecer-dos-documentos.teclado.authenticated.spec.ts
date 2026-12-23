import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  CONTRACHEQUE,
  IDENTIDADE,
  IMPOSTO,
  ITENS_DA_CONFERENCIA,
  cadastroDisponivel,
} from '../fixtures/parecer-dos-documentos';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  TEXTO_DA_DECISAO,
  abrirCadastro,
  abrirLista,
  botaoDeArquivo,
  botaoDeRegistrar,
  documento,
  esperarCadastro,
  itemDaConferencia,
  itensDoEditalDe,
  motivoDe,
  simularArmazenamento,
  textoDe,
  valorDe,
} from '../support/tela-do-parecer-dos-documentos';

/** O documento decidido muda de grupo: o próximo destino pode estar antes do foco. */
async function focar(page: Page, destino: Locator): Promise<void> {
  const antes = await destino.evaluate((elemento) => {
    const ativo = document.activeElement ?? document.body;
    return (ativo.compareDocumentPosition(elemento) & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
  });
  await tabularAte(page, destino, antes ? 'Shift+Tab' : 'Tab');
  await expect(destino).toBeFocused();
}

async function teclarEm(page: Page, destino: Locator, tecla = 'Enter'): Promise<void> {
  await focar(page, destino);
  await page.keyboard.press(tecla);
}

async function escreverEm(page: Page, destino: Locator, texto: string): Promise<void> {
  await focar(page, destino);
  await page.keyboard.type(texto);
}

function temIndicacaoDeFoco(destino: Locator): Promise<boolean> {
  return destino.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return estilo.outlineStyle !== 'none' || estilo.boxShadow !== 'none';
  });
}

function opcao(page: Page, titulo: string, nome: string): Locator {
  return documento(page, titulo).getByRole('radio', { name: nome, exact: true });
}

test.describe('Análise documental: uso só pelo teclado', () => {
  test('assume, abre, decide os documentos, marca a lista e registra', async ({ page }) => {
    const servidor = await abrirLista(page, { cadastros: [cadastroDisponivel()] });
    await teclarEm(page, page.getByRole('button', { name: /^Assumir o cadastro da linha 1,/ }));
    await teclarEm(page, page.getByRole('link', { name: /^Abrir o cadastro da linha 1,/ }));
    await esperarCadastro(page);

    await teclarEm(page, opcao(page, IDENTIDADE, 'Aceito'), 'Space');
    // Voltando com Shift+Tab, o foco entra no grupo sem escolha pela última opção.
    await teclarEm(page, opcao(page, CONTRACHEQUE, 'Não aceito'), 'Space');
    await expect(opcao(page, CONTRACHEQUE, 'Não aceito')).toBeChecked();
    await expect(opcao(page, CONTRACHEQUE, 'Não aceito')).toBeFocused();
    await teclarEm(page, motivoDe(page, CONTRACHEQUE), 'ArrowDown');
    await escreverEm(page, textoDe(page, CONTRACHEQUE), TEXTO_DA_DECISAO);
    await escreverEm(page, itensDoEditalDe(page, CONTRACHEQUE), '9.14');
    await page.keyboard.press('Enter');
    await teclarEm(page, opcao(page, IMPOSTO, 'Não aceito'), 'ArrowUp');
    await expect(opcao(page, IMPOSTO, 'Aceito')).toBeChecked();
    await expect(opcao(page, IMPOSTO, 'Aceito')).toBeFocused();

    for (const { texto } of ITENS_DA_CONFERENCIA) {
      const atendido = itemDaConferencia(page, texto).getByRole('radio', {
        name: 'Atendido',
        exact: true,
      });
      await teclarEm(page, atendido, 'Space');
      await expect(atendido).toBeChecked();
    }
    await teclarEm(page, botaoDeRegistrar(page));

    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    expect(servidor.pedidos('POST', '/pareceres')).toHaveLength(1);
  });

  test('ver e baixar o arquivo têm foco visível e funcionam pelo teclado', async ({ page }) => {
    await simularArmazenamento(page);
    const servidor = await abrirCadastro(page);

    for (const acao of ['Abrir', 'Baixar']) {
      const botao = botaoDeArquivo(page, acao, CONTRACHEQUE);
      await focar(page, botao);
      expect(await temIndicacaoDeFoco(botao)).toBe(true);
      const aba = page.waitForEvent('popup');
      await page.keyboard.press('Enter');
      const aberta = await aba;
      await expect(aberta).toHaveURL(/\/documento\?forma=/);
      await aberta.close();
    }

    const formas = servidor.pedidos('GET', '/arquivos/arquivo-i2/acesso').map((p) => p.busca);
    expect(formas).toEqual(['?forma=ParaVer', '?forma=ParaBaixar']);
  });
});
