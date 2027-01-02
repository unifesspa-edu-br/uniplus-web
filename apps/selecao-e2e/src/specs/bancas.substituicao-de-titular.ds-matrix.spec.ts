import { expect, test } from '@playwright/test';
import type { DesignacaoDaComposicaoDto } from '@uniplus/shared-data/selecao';
import {
  abrirAComposicao,
  avisos,
  botaoDoVice,
  DIOGO,
  ISABELLA,
  janela,
  MARLENE,
  RENATO,
  servidorDasSubstituicoes,
  substituicao,
} from '../support/api-das-substituicoes';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { CORS, SEM_CONTEUDO } from '../support/api-da-unidade-da-fase';
import { instalarPreferencia, temaDoProject } from '../support/tema';

test.describe('Substituição de titulares da banca — matriz DS @ds', () => {
  for (const largura of [1366, 1024]) {
    test(`mantém as palavras das tabelas inteiras a ${largura} px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await instalarPreferencia(page, temaDoProject(testInfo.project.name));
      const servidor = servidorDasSubstituicoes(
        [MARLENE, DIOGO, RENATO, ISABELLA],
        [substituicao(MARLENE, DIOGO)],
      );
      servidor.designacoes = servidor.designacoes.map((pessoa) => ({
        ...pessoa,
        portaria: 'P'.repeat(160),
      }));
      await abrirAComposicao(page, servidor);
      const tabelas = page.locator('sel-integrantes-da-banca .table-responsive');
      await expect(tabelas).toHaveCount(2);
      const palavras = await tabelas
        .locator('thead th, tbody td[data-label="Função"]')
        .evaluateAll((celulas) =>
          celulas.flatMap((celula) => {
            const nos = document.createTreeWalker(celula, NodeFilter.SHOW_TEXT);
            const medidas: { palavra: string; linhas: number }[] = [];
            while (nos.nextNode()) {
              const no = nos.currentNode;
              for (const trecho of (no.textContent ?? '').matchAll(/[\p{L}\p{N}]+/gu)) {
                const intervalo = document.createRange();
                intervalo.setStart(no, trecho.index);
                intervalo.setEnd(no, trecho.index + trecho[0].length);
                medidas.push({ palavra: trecho[0], linhas: intervalo.getClientRects().length });
              }
            }
            return medidas;
          }),
        );
      expect(palavras.map(({ palavra }) => palavra)).toEqual(
        expect.arrayContaining(['Titularidade', 'Função', 'Presidência', 'Integrante']),
      );
      expect(palavras.filter(({ linhas }) => linhas !== 1)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        largura,
      );
    });
  }

  test('aviso, tabelas e janela do substituto do vice cumprem axe, reflow e foco', async ({
    page,
  }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    const pessoas = [MARLENE, DIOGO, RENATO, ISABELLA];
    await abrirAComposicao(page, servidorDasSubstituicoes(pessoas, [substituicao(MARLENE, DIOGO)]));
    await expect(avisos(page)).toContainText('Falta registrar quem ocupa o lugar do vice.');
    await conferirAcessibilidadeDaTela(page);

    await botaoDoVice(page).press('Enter');
    await expect(janela(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
    await conferirAcessibilidadeDaTela(page);

    await page.keyboard.press('Escape');
    await expect(botaoDoVice(page)).toBeFocused();
  });

  test('revoga uma designação com confirmação e devolve o foco', async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    const servidor = servidorDasSubstituicoes([MARLENE, DIOGO, RENATO]);
    let pedidosDeRevogacao = 0;
    await abrirAComposicao(page, servidor);
    await page.route('**/composicao', (route) =>
      route.fulfill({
        status: 200,
        headers: CORS,
        contentType: 'application/json',
        body: JSON.stringify({
          consultadaEm: servidor.consultadaEm,
          designacoes: servidor.designacoes,
          substituicoes: servidor.substituicoes,
        }),
      }),
    );
    await page.route('**/designacoes/renato/revogacao', (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
      expect(route.request().method()).toBe('POST');
      pedidosDeRevogacao++;
      servidor.designacoes = servidor.designacoes.map((pessoa) =>
        pessoa.designacaoId === RENATO.id
          ? {
              ...pessoa,
              estado: {
                codigo: 'REVOGADA' as DesignacaoDaComposicaoDto['estado']['codigo'],
                rotulo: 'Revogada',
              },
              revogadaEm: servidor.consultadaEm,
              vigente: false,
            }
          : pessoa,
      );
      return route.fulfill(SEM_CONTEUDO);
    });
    await page.getByRole('button', { name: 'Revogar a designação de Renato Teste' }).click();
    const confirmacao = page.getByRole('dialog', { name: 'Revogar a designação' });
    await expect(confirmacao).toContainText('Revogar a designação de Renato Teste?');
    await conferirAcessibilidadeDaTela(page);
    await confirmacao.getByRole('button', { name: 'Revogar designação' }).click();
    await expect(confirmacao).toBeHidden();
    const linha = page.getByRole('row', { name: /Renato Teste/ });
    await expect(linha).toContainText('Revogada em');
    await expect(linha.getByText('Revogada', { exact: true })).toBeVisible();
    await expect(
      linha.getByRole('button', { name: 'Revogar a designação de Renato Teste' }),
    ).toHaveCount(0);
    expect(pedidosDeRevogacao).toBe(1);
    await expect(
      page
        .locator('sel-banca-do-processo')
        .getByRole('button', { name: /^Banca de análise documental/ }),
    ).toBeFocused();
    await conferirAcessibilidadeDaTela(page);
  });
});
