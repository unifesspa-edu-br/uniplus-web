import { expect, test, type Page } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { resetPasswords } from '../support/keycloak-login';
import { simularAceiteDoTermo } from '../support/aceite-do-termo-simulado';
import {
  cortarDownloadDaJanela,
  simularPerfisDaConta,
} from '../support/janela-do-termo-sem-download';
import {
  aceitar,
  conferirFocoRestaurado,
  CONTINUAR,
  entrar,
  guardarFocoAnterior,
  janela,
} from '../support/passos-do-aceite-do-termo';
import { abrirMeuPerfil } from '../support/passos-da-inscricao';

const aviso = (page: Page) => page.getByRole('dialog', { name: 'O termo não foi carregado' });

test.beforeAll(async () => {
  await resetPasswords([{ username: 'candidato', password: SENHA_DAS_PERSONAS }]);
});

test('avisa que o termo não carregou, e recarregar com a rede de volta apresenta a janela', async ({
  page,
}) => {
  const simulacao = await simularAceiteDoTermo(page);
  const download = await cortarDownloadDaJanela(page);
  await entrar(page, aviso(page));
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(aviso(page)).toHaveAccessibleDescription(/recarregue a página.*não salvou/);
  expect(await horizontalOverflow(page)).toEqual([]);
  for (const botao of ['Recarregar', CONTINUAR])
    await expect(aviso(page).getByRole('button', { name: botao })).toBeInViewport();
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
  expect(simulacao.chaves).toHaveLength(0);

  await download.religar();
  await aviso(page).getByRole('button', { name: 'Recarregar' }).press('Enter');
  await aceitar(page);
  await expect(janela(page)).toHaveCount(0);
  expect(simulacao.chaves).toHaveLength(1);
});

test('fecha por Esc devolvendo o foco, e reaparece quando uma ação é recusada', async ({
  page,
}) => {
  await guardarFocoAnterior(page);
  const simulacao = await simularAceiteDoTermo(page);
  const conta = await simularPerfisDaConta(page);
  await cortarDownloadDaJanela(page);
  await entrar(page, aviso(page));

  await page.keyboard.press('Escape');
  await expect(aviso(page)).toHaveCount(0);
  await conferirFocoRestaurado(page);

  conta.perfis = 'recusados-por-termo-pendente';
  await abrirMeuPerfil(page);
  await expect(aviso(page)).toBeVisible();
  await aviso(page).getByRole('button', { name: CONTINUAR }).click();
  await expect(aviso(page)).toHaveCount(0);
  expect(simulacao.chaves).toHaveLength(0);
});

test('reaparece pelo botão «Ler e aceitar o termo»', async ({ page }) => {
  await simularAceiteDoTermo(page);
  const conta = await simularPerfisDaConta(page);
  await cortarDownloadDaJanela(page);
  await entrar(page, aviso(page));
  await aviso(page).getByRole('button', { name: 'Fechar' }).click();
  await expect(aviso(page)).toHaveCount(0);

  conta.perfis = 'aguardando-aceite';
  await abrirMeuPerfil(page);
  await page.getByRole('button', { name: 'Ler e aceitar o termo' }).click();
  await expect(aviso(page)).toBeVisible();
});
