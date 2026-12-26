import { expect, test, type Page } from '@playwright/test';
import { cadastroConcluidoDeOutraPessoa } from '../fixtures/parecer-dos-documentos';
import { ServidorDoParecer } from '../support/api-do-parecer-dos-documentos';
import { abrirCadastro } from '../support/tela-do-parecer-dos-documentos';

const JUSTIFICATIVA = 'Rever o contracheque.';

async function abrirConcluido(page: Page): Promise<ServidorDoParecer> {
  const cadastros = [cadastroConcluidoDeOutraPessoa()];
  return abrirCadastro(page, new ServidorDoParecer({ cadastros, podeConduzir: true }));
}

async function abrirDialogo(page: Page) {
  const botao = page.getByRole('button', { name: 'Devolver para nova análise' });
  await botao.focus();
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog', { name: 'Devolver para nova análise' });
  return {
    botao,
    dialogo,
    campo: dialogo.getByRole('textbox', { name: 'Justificativa' }),
    confirmar: dialogo.getByRole('button', { name: 'Confirmar devolução' }),
  };
}

test.describe('Análise documental: devolução', () => {
  test('a presidência devolve com justificativa, só pelo teclado', async ({ page }) => {
    const servidor = await abrirConcluido(page);
    const { botao, dialogo, campo, confirmar } = await abrirDialogo(page);
    await confirmar.focus();
    await page.keyboard.press('Enter');
    await expect(campo).toBeFocused();
    await expect(campo).toHaveAccessibleDescription(/Escreva a justificativa\./);
    expect(servidor.pedidos('POST', '/devolucoes')).toEqual([]);

    await page.keyboard.type(JUSTIFICATIVA);
    await confirmar.focus();
    await page.keyboard.press('Enter');

    await expect(dialogo).toBeHidden();
    await expect(page.getByText(`Justificativa: ${JUSTIFICATIVA}`)).toBeVisible();
    await expect(botao).toHaveCount(0);
    await expect(
      page.locator('[tabindex="-1"]:focus', { hasText: 'Cadastro devolvido para nova análise.' }),
    ).toBeVisible();
    const [envio] = servidor.pedidos('POST', '/devolucoes');
    expect(envio.corpo).toEqual({ justificativa: JUSTIFICATIVA });
    expect(envio.cabecalhos['if-match']).toBe('"1"');
  });

  test('sem resposta, consulta o cadastro e repete o mesmo envio', async ({ page }) => {
    const servidor = await abrirConcluido(page);
    const chaves: string[] = [];
    await page.route(/\/devolucoes$/, async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fallback();
      chaves.push(route.request().headers()['idempotency-key']);
      return chaves.length === 1 ? route.abort() : route.fallback();
    });
    const { dialogo, campo, confirmar } = await abrirDialogo(page);
    await campo.fill(JUSTIFICATIVA);
    await confirmar.click();

    await expect(dialogo.getByText(/O cadastro ainda não aparece como devolvido\./)).toBeVisible();
    await confirmar.click();

    await expect(dialogo).toBeHidden();
    expect(chaves).toHaveLength(2);
    expect(chaves[1]).toBe(chaves[0]);
    expect(servidor.pedidos('POST', '/devolucoes')).toHaveLength(1);
  });
});
