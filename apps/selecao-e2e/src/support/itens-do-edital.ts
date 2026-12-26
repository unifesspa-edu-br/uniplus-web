import { expect, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow } from '@uniplus/shared-e2e';

/** Como o que vem colado de um PDF: o caractere de largura zero não se vê. */
const LARGURA_ZERO = '\u200B';

/** O que fica no campo depois de `informarItensDoEdital`, na ordem: é o que o pedido leva. */
export const ITENS_INFORMADOS: readonly string[] = ['3.8', '9.2.1 a)'];

async function informar(campo: Locator, item: string): Promise<void> {
  await campo.fill(item);
  await campo.press('Enter');
}

async function conferirEmTelaEstreita(pagina: Page): Promise<void> {
  const tamanho = pagina.viewportSize();
  await pagina.setViewportSize({ width: 320, height: 800 });
  expect(await horizontalOverflow(pagina)).toEqual([]);
  if (tamanho) await pagina.setViewportSize(tamanho);
}

/**
 * Informa, corrige e retira itens do edital num parecer da banca: um item com caractere invisível,
 * que a tela retira, e outro repetido, que ela recusa. Com os itens na tela, confere que nada passa da
 * largura de um celular estreito. `parecer` é a área que tem um só campo de itens.
 */
export async function informarItensDoEdital(parecer: Locator): Promise<void> {
  const campo = parecer.getByRole('textbox', { name: /Itens do edital/ });
  await informar(campo, `3.${LARGURA_ZERO}8`);
  await informar(campo, '9.2');
  await informar(campo, '9.2');
  await expect(parecer.getByText('«9.2» já está na lista. Apague a repetição.')).toBeVisible();
  await campo.fill('');
  await parecer.getByRole('button', { name: 'Retirar 9.2', exact: true }).click();
  await informar(campo, '9.2.1 a)');
  await expect(parecer.locator('.campo-de-etiquetas__texto')).toHaveText([...ITENS_INFORMADOS]);
  await conferirEmTelaEstreita(parecer.page());
}
