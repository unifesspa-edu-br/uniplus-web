import { expect, test, type Page } from '@playwright/test';
import { cortarDownloadDaTela, mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { CORS_HEADERS } from '../support/api-da-revisao';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { responder } from '../support/responder';

const aviso = (page: Page) => page.getByRole('dialog', { name: 'A tela não foi carregada' });
const ALVO = 'Cadastro do processo seletivo';

test('avisa quando o cadastro do processo não baixa e recarregar abre a tela pedida', async ({
  page,
}) => {
  await responder(page, /\/api\//, [], CORS_HEADERS);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  const download = await cortarDownloadDaTela(page, ALVO);

  await page.goto('/processo-seletivo/novo');

  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(aviso(page)).toHaveAccessibleDescription(/recarregue a página.*não salvou/);
  await expect(aviso(page).getByRole('button', { name: 'Recarregar' })).toBeFocused();
  await expect(aviso(page).getByRole('button', { name: 'Continuar nesta tela' })).toHaveCount(0);

  await download.religar();
  await aviso(page).getByRole('button', { name: 'Recarregar' }).press('Enter');

  await expect(page).toHaveURL(/\/processo-seletivo\/novo$/);
  await expect(page.getByRole('navigation', { name: 'Etapas do cadastro' })).toBeVisible();
});
