import { expect, type Page } from '@playwright/test';
import { tabularAte } from './cenario-das-regras-de-comprovacao';

export async function conferirFocoVisivel(page: Page): Promise<void> {
  const foco = page.locator(':focus-visible');
  await expect(foco).toHaveCount(1);
  const indicador = await foco.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return (
      (estilo.outlineStyle !== 'none' && parseFloat(estilo.outlineWidth) > 0) ||
      estilo.boxShadow !== 'none'
    );
  });
  expect(indicador).toBe(true);
}

async function escrever(page: Page, seletor: string, valor: string): Promise<void> {
  const campo = page.locator(seletor);
  await tabularAte(page, campo);
  await conferirFocoVisivel(page);
  await page.keyboard.type(valor);
}

async function informarData(
  page: Page,
  seletor: string,
  data: string,
  hora?: string,
): Promise<void> {
  const campo = page.locator(seletor);
  await tabularAte(page, campo);
  await conferirFocoVisivel(page);
  await page.keyboard.type(data);
  if (hora !== undefined) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.type(hora);
  }
}

export async function preencherPeloTeclado(page: Page): Promise<void> {
  await escrever(page, '#rev-numero', '123');
  await tabularAte(page, page.locator('#rev-tipo-ato'));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await escrever(page, '#rev-orgao', 'Reitoria');
  await escrever(page, '#rev-serie', '1');
  await escrever(page, '#rev-ano', '2027');
  await informarData(page, '#rev-data-do-ato', '01012027');
  await escrever(page, '#rev-assinante', 'Reitoria');
  await preencherPeriodo(page);
}

async function preencherPeriodo(page: Page): Promise<void> {
  await informarData(page, '#rev-periodo-inicio', '01052027', '0800AM');
  await informarData(page, '#rev-periodo-fim', '10052027', '0600PM');
  await expect(page.locator('#rev-data-do-ato')).toHaveValue('2027-01-01');
  await expect(page.locator('#rev-periodo-inicio')).toHaveValue('2027-05-01T08:00');
  await expect(page.locator('#rev-periodo-fim')).toHaveValue('2027-05-10T18:00');
  await tabularAte(page, page.getByRole('button', { name: 'Atualizar checklist' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Nenhuma pendência estrutural.')).toBeVisible();
}

export async function conferirFocoNoDialogo(page: Page): Promise<void> {
  const dialogo = page.getByRole('dialog');
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    await page.keyboard.press('Tab');
    await expect(dialogo.locator(':focus')).toHaveCount(1);
    await conferirFocoVisivel(page);
  }
  await page.keyboard.press('Shift+Tab');
  await expect(dialogo.locator(':focus')).toHaveCount(1);
  await conferirFocoVisivel(page);
}
