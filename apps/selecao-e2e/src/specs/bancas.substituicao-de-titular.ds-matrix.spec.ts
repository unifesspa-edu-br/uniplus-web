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
