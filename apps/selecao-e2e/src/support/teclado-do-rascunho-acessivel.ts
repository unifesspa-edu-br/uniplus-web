import { expect, type Locator, type Page } from '@playwright/test';
import { focoForaDaPaginaPorTras } from '@uniplus/shared-e2e';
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

/**
 * A ordem de dia e mês e o relógio de 12 ou 24 horas do campo nativo seguem o idioma da máquina.
 * Por isso as datas têm dia igual ao mês e os horários ficam antes do meio-dia, com o `A` que o
 * relógio de 12 horas exige e o de 24 horas ignora. Só o Chromium precisa avançar com seta
 * após a data e os minutos; o Firefox avança sozinho.
 */
export async function informarData(
  page: Page,
  seletor: string | Locator,
  data: string,
  horaDaManha?: string,
): Promise<void> {
  const campo = typeof seletor === 'string' ? page.locator(seletor) : seletor;
  await tabularAte(page, campo);
  await conferirFocoVisivel(page);
  await page.keyboard.type(data);
  if (horaDaManha !== undefined) await informarHoraDaManha(page, horaDaManha);
}

async function informarHoraDaManha(page: Page, horaEMinuto: string): Promise<void> {
  const chromium = page.context().browser()?.browserType().name() === 'chromium';
  if (chromium) await page.keyboard.press('ArrowRight');
  await page.keyboard.type(horaEMinuto);
  if (chromium) await page.keyboard.press('ArrowRight');
  await page.keyboard.type('A');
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
  await informarData(page, '#rev-periodo-inicio', '05052027', '0800');
  await informarData(page, '#rev-periodo-fim', '10102027', '1100');
  await expect(page.locator('#rev-data-do-ato')).toHaveValue('2027-01-01');
  await expect(page.locator('#rev-periodo-inicio')).toHaveValue('2027-05-05T08:00');
  await expect(page.locator('#rev-periodo-fim')).toHaveValue('2027-10-10T11:00');
  await tabularAte(page, page.getByRole('button', { name: 'Atualizar checklist' }), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Nenhuma pendência estrutural.')).toBeVisible();
}

export async function conferirFocoNoDialogo(page: Page): Promise<void> {
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    await tabularSemSairDoDialogo(page, 'Tab');
  }
  await tabularSemSairDoDialogo(page, 'Shift+Tab');
}

async function tabularSemSairDoDialogo(page: Page, tecla: 'Tab' | 'Shift+Tab'): Promise<void> {
  await page.keyboard.press(tecla);
  expect(await page.evaluate(focoForaDaPaginaPorTras)).toBe(true);
  if (await page.getByRole('dialog').locator(':focus').count()) {
    await conferirFocoVisivel(page);
  }
}
