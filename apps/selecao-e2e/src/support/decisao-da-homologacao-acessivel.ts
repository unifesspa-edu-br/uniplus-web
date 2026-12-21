import { expect, type Page } from '@playwright/test';
import { ID_DO_PROCESSO_COMPLETO } from '../fixtures/processo-publicado-completo';
import { mockarDecisaoDaHomologacao } from './api-da-decisao-da-homologacao';

export const FASE = '00000000-0000-4000-8000-000000000020';
export const BANCA = '00000000-0000-4000-8000-000000000021';
export const FAVORAVEL = '00000000-0000-4000-8000-000000000011';
export const URL = `/processo-seletivo/${ID_DO_PROCESSO_COMPLETO}/fases/${FASE}/bancas/${BANCA}/decisao-da-homologacao`;

export async function abrir(page: Page, recusarPost = false, segurarEnvio?: Promise<void>) {
  const envios = await mockarDecisaoDaHomologacao(page, {
    faseId: FASE,
    bancaId: BANCA,
    recusarPost,
    segurarEnvio,
  });
  await page.goto(URL);
  await expect(page.getByRole('table')).toBeVisible();
  return envios;
}

export async function abrirIndividual(page: Page, acao: 'Deferir' | 'Indeferir') {
  await page.getByRole('button', { name: `${acao} inscrição 2027000001`, exact: true }).click();
  return page.getByRole('dialog', { name: `${acao} inscrição`, exact: true });
}

export async function abrirConjunto(page: Page) {
  await page.getByLabel('Sugestão da apuração').selectOption({ label: 'Sugere deferir' });
  await page.getByLabel('Parecer registrado').selectOption({ label: 'Sem parecer' });
  await expect(page.getByLabel('Sugestão da apuração')).toHaveValue('DEFERIR');
  await expect(page.getByLabel('Parecer registrado')).toHaveValue('SEM_PARECER');
  await page.getByRole('button', { name: 'Deferir 2 inscrições do filtro', exact: true }).click();
  return page.getByRole('dialog', { name: 'Deferir inscrições', exact: true });
}
