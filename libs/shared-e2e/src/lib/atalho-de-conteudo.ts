import { expect, type Locator, type Page } from '@playwright/test';

/** Deixa o conteúdo mais alto que a tela e rolado até o fim, para quem o focar ter de voltar. */
export async function rolarAteOFim(conteudo: Locator): Promise<void> {
  await conteudo.evaluate((principal) => {
    const enchimento = document.createElement('div');
    enchimento.style.cssText = 'height: 200vh; flex-shrink: 0';
    principal.append(enchimento);
    enchimento.scrollIntoView({ block: 'end' });
  });
}

/** Sem rolagem própria e com a primeira linha à vista, não recortada pela área que rola. */
export const noComeco = (conteudo: Locator): Promise<boolean> =>
  conteudo.evaluate((principal) => {
    const { left, width, top } = principal.getBoundingClientRect();
    const naPrimeiraLinha = document.elementFromPoint(left + width / 2, top + 2);
    return principal.scrollTop === 0 && principal.contains(naPrimeiraLinha);
  });

async function acionarPeloTeclado(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Ir para o conteúdo principal' }).focus();
  await page.keyboard.press('Enter');
}

/**
 * Aciona pelo teclado o atalho «Ir para o conteúdo principal» e confere que o começo do conteúdo vem
 * à tela com o foco, sem trocar de endereço nem carregar a página de novo, que perderia o digitado
 * (WCAG 2.4.1).
 */
export async function conferirAtalhoDeConteudo(page: Page): Promise<void> {
  const endereco = page.url();
  // A marca some se a página for carregada de novo.
  await page.evaluate(() => document.documentElement.setAttribute('data-sem-recarga', ''));

  const conteudo = page.getByRole('main');
  await rolarAteOFim(conteudo);

  await acionarPeloTeclado(page);

  await expect(conteudo).toBeFocused();
  await expect.poll(() => noComeco(conteudo)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-sem-recarga', '');
  expect(page.url()).toBe(endereco);
}
