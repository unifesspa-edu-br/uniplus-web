import { expect, type Page } from '@playwright/test';
import { preencherAtoEPeriodo } from './passos-da-revisao-conformidade';

export async function preencherPublicacao(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Abrir o edital' })).toBeVisible();
  await preencherAtoEPeriodo(page);
  await page.getByRole('button', { name: 'Atualizar checklist' }).click();
  await expect(page.getByText('Nenhuma pendência estrutural.')).toBeVisible();
}

export async function abrirConfirmacao(page: Page): Promise<void> {
  await preencherPublicacao(page);
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

async function conferirCaixaDaRecusa(page: Page): Promise<void> {
  const caixa = page
    .getByRole('alert')
    .filter({ hasText: 'Confira as pendências antes de publicar' });
  await expect(caixa).toBeFocused();
  await expect(caixa.getByRole('listitem')).toHaveText([
    'Primeira causa (código UM)',
    'Segunda causa (código DOIS)',
  ]);
}

async function conferirOndeCorrigir(page: Page): Promise<void> {
  const ondeCorrigir = page.getByRole('region', { name: 'Onde corrigir' });
  await expect(ondeCorrigir.getByRole('listitem')).toHaveText([
    /Primeira causa\s*Código:\s*UM[\s\S]*Ponto do documento: \/primeiro/,
    /Segunda causa\s*Código:\s*DOIS[\s\S]*Ponto do documento: \/segundo/,
  ]);
}

/**
 * Depois da recusa da publicação, a caixa recebe o foco e diz as causas; «Onde corrigir» repete
 * cada uma com o código e o ponto do documento. As duas na ordem recebida, uma vez em cada lugar.
 */
export async function conferirCausasDaPublicacaoRecusada(page: Page): Promise<void> {
  await conferirCaixaDaRecusa(page);
  await conferirOndeCorrigir(page);
  for (const causa of ['Primeira causa', 'Segunda causa']) {
    await expect(page.getByText(causa).and(page.locator(':visible'))).toHaveCount(2);
  }
}
