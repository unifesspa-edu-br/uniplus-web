import { expect, type Locator, type Page } from '@playwright/test';
import {
  assertAaaVisualContract,
  assertReflowContract,
  assertTextSpacingResilience,
  esperarOperacaoEmCurso,
  runAxeWcagAAAApplicable,
} from '@uniplus/shared-e2e';
import { inscricaoNaLista } from './passos-da-inscricao';
import type { PreferenciaDaMatriz } from './preferencia-de-acessibilidade';

export const PROCESSO = 'Processo de teste';
export const MOTIVO = 'Mudei de curso';

export async function abrirDialogo(page: Page, nome: string): Promise<Locator> {
  await inscricaoNaLista(page, PROCESSO).getByRole('button', { name: nome }).click();
  return page.getByRole('dialog', { name: nome });
}

export async function confirmarCancelamento(dialogo: Locator): Promise<void> {
  await dialogo.getByLabel('Motivo do cancelamento (opcional)').fill(MOTIVO);
  await dialogo.getByRole('button', { name: 'Cancelar inscrição' }).click();
}

export async function confirmarDescarte(dialogo: Locator): Promise<void> {
  await expect(dialogo.getByRole('textbox')).toHaveCount(0);
  await dialogo.getByRole('button', { name: 'Descartar rascunho' }).click();
}

async function conferirBotao(dialogo: Locator, nome: string, frase: string): Promise<void> {
  const botao = dialogo.getByRole('button', { name: nome, exact: true });
  await expect(botao).toHaveAttribute('aria-disabled', 'true');
  await expect(botao).not.toHaveAttribute('disabled');
  await expect(botao).toHaveAccessibleDescription(frase);
}

async function conferirPermanencia(page: Page, dialogo: Locator): Promise<void> {
  await expect(dialogo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Voltar' }).dispatchEvent('click');
  await expect(dialogo).toBeVisible();
}

export async function conferirEnvioEmCurso(
  page: Page,
  dialogo: Locator,
  nome: string,
  frase: string,
): Promise<void> {
  await conferirPermanencia(page, dialogo);
  await esperarOperacaoEmCurso(dialogo, frase);
  await expect(dialogo.locator('p[aria-live="polite"][id^="ui-dialog-operacao-"]')).toHaveText(
    frase,
  );
  await conferirBotao(dialogo, 'Voltar', frase);
  await conferirBotao(dialogo, nome, frase);
}

export async function conferirMotivo(dialogo: Locator): Promise<void> {
  const campo = dialogo.getByLabel('Motivo do cancelamento (opcional)');
  await expect(campo).toBeDisabled();
  await expect(campo).toHaveValue(MOTIVO);
}

export async function conferirAcessibilidadeDuranteOEnvio(
  page: Page,
  preferencia: PreferenciaDaMatriz,
): Promise<void> {
  expect((await runAxeWcagAAAApplicable(page)).violations).toEqual([]);
  await assertAaaVisualContract(page, { fontMode: preferencia.fonte });
  await assertReflowContract(page);
  await assertTextSpacingResilience(page);
}

export async function conferirCancelamento(page: Page, dialogo: Locator): Promise<void> {
  await expect(dialogo).toBeHidden();
  await expect(
    page.getByRole('status').filter({ hasText: 'Inscrição em Processo de teste cancelada.' }),
  ).toBeVisible();
  const inscricao = inscricaoNaLista(page, PROCESSO);
  await expect(inscricao).toContainText('Cancelada');
  await expect(inscricao).toContainText('Motivo: Mudei de curso');
}

export async function conferirDescarte(page: Page, dialogo: Locator): Promise<void> {
  await expect(dialogo).toBeHidden();
  await expect(
    page.getByRole('status').filter({ hasText: 'Rascunho de Processo de teste descartado.' }),
  ).toBeVisible();
  await expect(inscricaoNaLista(page, PROCESSO)).toHaveCount(0);
  // O título: a lista vazia repete o mesmo texto no aviso para leitor de tela.
  await expect(page.getByRole('heading', { name: 'Não há inscrições cadastradas.' })).toBeVisible();
}
