import { expect, test, type Locator } from '@playwright/test';
import {
  abrirCronograma,
  CODIGO,
  ID_RECUSA,
  MENSAGEM,
  TIPO,
} from '../support/recusa-da-referencia-temporal';

async function esperarRetanguloEstavel(caixa: Locator): Promise<void> {
  let anterior = '';
  let repeticoes = 0;
  await expect
    .poll(
      async () => {
        const retangulo = await caixa.boundingBox();
        const atual = JSON.stringify(retangulo);
        repeticoes = atual === anterior ? repeticoes + 1 : 0;
        anterior = atual;
        return repeticoes;
      },
      { intervals: [100] },
    )
    .toBeGreaterThanOrEqual(3);
}

test.describe('Foco na recusa da gravação do cronograma — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await abrirCronograma(page, testInfo);
    await page.getByRole('button', { name: /Gravar e avançar/ }).click();
    await expect(page.locator('.step-error')).toBeFocused();
  });

  test('a caixa recebe o foco e o campo recusado continua associado à mensagem e ao código', async ({
    page,
  }) => {
    const caixa = page.getByRole('group', { name: 'Há 1 erro no formulário' });
    const campo = page.locator(TIPO);
    const recusa = page.locator(`#${ID_RECUSA}`);
    await expect(caixa).toBeFocused();
    await expect(campo).not.toBeFocused();
    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(campo).toHaveAttribute('aria-describedby', new RegExp(`\\b${ID_RECUSA}\\b`));
    await expect(recusa).toContainText(MENSAGEM);
    await expect(recusa).toContainText(CODIGO);
    await expect(caixa).toContainText(MENSAGEM);
    await expect(caixa).toContainText(CODIGO);
  });

  test('a caixa tem nome ligado ao título e anuncia as mensagens', async ({ page }) => {
    const caixa = page.getByRole('group', { name: 'Há 1 erro no formulário' });
    await expect(caixa).toHaveAttribute('aria-labelledby', 'resumo-do-erro-do-passo-titulo');
    await expect(caixa.locator('#resumo-do-erro-do-passo-titulo')).toHaveText(
      'Há 1 erro no formulário',
    );
    await expect(caixa.getByRole('alert')).toContainText(MENSAGEM);
    await expect(caixa.getByRole('alert')).toContainText(CODIGO);
  });

  test('a caixa fica visível depois da rolagem', async ({ page }) => {
    const caixa = page.locator('.step-error');
    await esperarRetanguloEstavel(caixa);
    const posicao = await caixa.evaluate((elemento) => {
      const retangulo = elemento.getBoundingClientRect();
      const barra = document.querySelector('.step-bar')?.getBoundingClientRect();
      const limite = barra && barra.height > 0 ? Math.max(0, barra.bottom) : 0;
      return {
        topo: retangulo.top,
        base: retangulo.bottom,
        limite,
        alturaDaTela: window.innerHeight,
        baseMaxima:
          retangulo.height <= window.innerHeight - limite
            ? window.innerHeight + 1
            : Number.POSITIVE_INFINITY,
      };
    });
    expect(posicao.topo).toBeGreaterThanOrEqual(posicao.limite - 1);
    expect(posicao.topo).toBeLessThan(posicao.alturaDaTela);
    expect(posicao.base).toBeLessThanOrEqual(posicao.baseMaxima);
  });
});
