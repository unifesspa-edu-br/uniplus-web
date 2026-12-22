import { expect, type Locator, type Page } from '@playwright/test';

import { comprovante } from './passos-da-inscricao';
import type { Persona } from './persona-da-inscricao';

const linhaDoComprovante = (page: Page, rotulo: string): Locator =>
  comprovante(page).locator('dl > div', { has: page.getByText(rotulo, { exact: true }) });

export async function conferirUsoDoNomeSocial(page: Page, escolha: 'Sim' | 'Não'): Promise<void> {
  await expect(linhaDoComprovante(page, 'Uso do nome social')).toContainText(escolha);
}

/**
 * No papel e no PDF salvo dele vale o que a mídia de impressão mostra, também a quem usa leitor de
 * tela: por isso a conferência olha o texto desenhado e a árvore de acessibilidade.
 */
async function conferirNoPapel(page: Page, linha: Locator, cpf: string): Promise<void> {
  await page.emulateMedia({ media: 'print' });
  await expect(linha).toContainText(cpf, { useInnerText: true });
  expect(await linha.ariaSnapshot()).toContain(cpf);
  await page.emulateMedia({ media: null });
}

/** O CPF do próprio titular abre mascarado na tela, o botão alterna e o papel sai completo. */
export async function conferirCpfDoTitular(page: Page, titular: Persona): Promise<void> {
  const cpf = (titular.cpf ?? '').replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  expect(cpf, `falta o CPF de ${titular.usuario} no apoio do teste`).not.toBe('');
  const linha = linhaDoComprovante(page, 'CPF');
  const botao = linha.getByRole('button', { name: 'Mostrar CPF' });
  await expect(linha).toContainText(titular.cpfMascarado, { useInnerText: true });
  await expect(linha).not.toContainText(cpf, { useInnerText: true });
  await conferirNoPapel(page, linha, cpf);
  await botao.click();
  await expect(linha).toContainText(cpf, { useInnerText: true });
  await botao.click();
  await expect(botao).toHaveAttribute('aria-pressed', 'false');
  await conferirNoPapel(page, linha, cpf);
}
