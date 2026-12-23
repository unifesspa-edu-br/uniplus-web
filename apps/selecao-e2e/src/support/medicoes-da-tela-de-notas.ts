import { expect, type Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';
import { ROTA_DA_TELA, simularApi, type Cenario } from '../fixtures/notas-do-enem';

export async function abrirComEdicao(page: Page, cenario: Cenario = {}): Promise<void> {
  await simularApi(page, cenario);
  await page.goto(ROTA_DA_TELA);
  await expect(page.getByRole('heading', { level: 1, name: 'Notas do ENEM' })).toBeVisible();
  await page.getByLabel('Edição do ENEM', { exact: true }).first().selectOption('2025');
  await page.getByLabel('Edição do ENEM', { exact: true }).last().selectOption('2025');
  await expect(page.getByRole('heading', { name: 'Envios gerados desta edição' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Importações de notas desta edição' }),
  ).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Carregando' })).toHaveCount(0);
}

/** Com um só leiaute ativo a tela já o escolhe e não mostra o campo; com mais, o operador escolhe. */
export async function escolherLeiauteDeRetorno(page: Page): Promise<void> {
  const campo = page.getByLabel('Leiaute do arquivo de retorno');
  if ((await campo.count()) > 0) await campo.selectOption({ index: 1 });
}

/** Compara a largura rolável com a visível: medir o `body` não basta para um filho mais largo que a janela. */
export async function transbordo(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const raiz = document.documentElement;
    return raiz.scrollWidth > raiz.clientWidth + 1;
  });
}

export function identificadoresDe(resultado: AxeResults): string[] {
  return resultado.violations.map((violacao) => violacao.id);
}
