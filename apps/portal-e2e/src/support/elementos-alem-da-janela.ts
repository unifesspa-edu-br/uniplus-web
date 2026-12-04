import type { Page } from '@playwright/test';

export async function elementosAlemDaJanela(page: Page): Promise<string[]> {
  return page.getByRole('main').evaluate((principal) =>
    Array.from(principal.querySelectorAll('*'))
      .filter((elemento) => elemento.getClientRects().length > 0)
      .filter((elemento) => elemento.getBoundingClientRect().right > window.innerWidth)
      .map((elemento) => `${elemento.tagName.toLowerCase()}.${elemento.classList.value}`),
  );
}
