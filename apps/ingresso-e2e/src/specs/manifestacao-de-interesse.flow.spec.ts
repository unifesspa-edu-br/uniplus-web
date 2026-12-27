import { expect, test, type Page } from '@playwright/test';
import {
  assertReflowContract,
  mockPermissoesEfetivas,
  runAxeWcagAA,
  tabAte,
} from '@uniplus/shared-e2e';
import {
  CAMINHO_DA_PAGINA,
  PRAZO_GRAVADO,
  PROCESSO_ID,
  simularApi,
} from '../fixtures/api-da-manifestacao';

/** Prazo e confirmações da manifestação de interesse, com a API simulada. */

const DEFINIR = 'selecao:manifestacoes-de-interesse:definir-prazo';
const CONSULTAR = 'selecao:manifestacoes-de-interesse:consultar';

const fim = (page: Page) => page.getByLabel('Fim do prazo');
const registrar = (page: Page) => page.getByRole('button', { name: 'Registrar prazo' });

async function abrirAPagina(page: Page) {
  await mockPermissoesEfetivas(page, [DEFINIR, CONSULTAR]);
  const servidor = await simularApi(page);
  await page.goto(CAMINHO_DA_PAGINA);
  await expect(page.getByLabel('Início do prazo')).toHaveValue('2027-02-10T08:00');
  return servidor;
}

test.describe('Manifestação de interesse', () => {
  test('chega à chamada e adia o fim só com o teclado', async ({ page }) => {
    await mockPermissoesEfetivas(page, [DEFINIR, CONSULTAR]);
    const servidor = await simularApi(page);
    await page.goto('/manifestacoes-de-interesse');

    await tabAte(page, page.getByRole('link', { name: 'Processo Seletivo Fictício 2027' }));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${PROCESSO_ID}/MATRICULA$`));
    await fim(page).fill('2027-02-15T18:00');
    await tabAte(page, registrar(page));
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('notification-host-title')).toHaveText('Prazo registrado');
    const regioesDeAnuncio = page.locator('[aria-live], [role="status"], [role="alert"]');
    await expect(regioesDeAnuncio.getByText('Prazo registrado', { exact: true })).toHaveCount(1);
    expect(servidor.gravacoes).toEqual([
      { inicio: PRAZO_GRAVADO.inicio, fim: '2027-02-15T18:00:59-03:00' },
    ]);
  });

  test('leva o foco ao aviso da recusa e anuncia a recusa no campo', async ({ page }) => {
    const servidor = await abrirAPagina(page);
    servidor.recusas = [
      {
        field: 'fim',
        code: 'uniplus.selecao.manifestacao_de_interesse.prazo_iniciado_so_pode_ser_adiado',
        message: 'O fim só pode ser adiado.',
      },
    ];

    await registrar(page).press('Enter');

    const aviso = page.locator('[data-recusa-geral]');
    await expect(aviso).toBeFocused();
    await expect(aviso).toContainText('O fim só pode ser adiado.');
    await expect(fim(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(fim(page)).toHaveAccessibleDescription(/O fim só pode ser adiado\./);
  });

  test('volta da página à lista de processos quando há uma só fase', async ({ page }) => {
    await abrirAPagina(page);

    await page.getByRole('link', { name: 'Voltar aos processos' }).press('Enter');

    await expect(page).toHaveURL(/\/manifestacoes-de-interesse$/);
  });

  for (const width of [320, 768, 1280]) {
    test(`em ${width} px mostra o prazo e a lista sem rolagem lateral`, async ({ page }) => {
      await page.setViewportSize({ width, height: 720 });
      await abrirAPagina(page);

      await expect(page.getByText('2027-000001')).toBeVisible();
      await assertReflowContract(page);
      expect((await runAxeWcagAA(page)).violations).toEqual([]);
    });
  }

  test('pelo endereço, sem as permissões, mostra a recusa', async ({ page }) => {
    await mockPermissoesEfetivas(page, ['selecao:processos:acompanhar']);

    await page.goto(CAMINHO_DA_PAGINA);

    await expect(page.getByRole('heading', { name: 'Acesso negado' })).toBeVisible();
  });
});
