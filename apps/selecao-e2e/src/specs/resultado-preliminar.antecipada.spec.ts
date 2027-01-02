import { expect, test, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import { abrirConferenciaParaPublicar } from '../support/api-da-publicacao-da-chamada';
import { conferirTelaEmCadaLargura } from '../support/api-das-publicacoes-da-fase';
import { resetPasswords } from '../support/keycloak-login';
import {
  acionarPeloTeclado,
  conferirAtoPublicado,
  confirmacao,
  confirmarNaJanela,
  enviarFormulario,
  formulario,
  preencherFormulario,
  publicarResultado,
} from '../support/publicacao-da-chamada-na-tela';
import { instalarPreferencia } from '../support/tema';

/** A publicação do resultado de uma chamada antes do início da fase, com a API simulada. */

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

const INICIO_FUTURO = '2099-02-10T12:00:00Z';
const JA_PUBLICADO = 'O resultado desta chamada já foi publicado. Veja o ato abaixo.';
const PERGUNTA = 'Quero publicar antes da data prevista';

const abrirAntesDoInicio = (page: Page) =>
  abrirConferenciaParaPublicar(page, { inicioDaFase: INICIO_FUTURO });

const caixa = (page: Page) => confirmacao(page).getByRole('checkbox', { name: PERGUNTA });

async function enviarEEsperarAData(page: Page): Promise<void> {
  await acionarPeloTeclado(page, enviarFormulario(page));
  // A data só aparece depois de a confirmação reler a conferência.
  await expect(confirmacao(page)).toContainText('A fase começa em');
}

async function abrirAConfirmacao(page: Page): Promise<void> {
  await publicarResultado(page).click();
  await preencherFormulario(page);
  await enviarEEsperarAData(page);
}

test('antes do início, publica pelo teclado só depois de marcar a caixa', async ({ page }) => {
  const api = await abrirAntesDoInicio(page);
  await expect(publicarResultado(page)).toBeVisible();
  await acionarPeloTeclado(page, publicarResultado(page));
  await preencherFormulario(page);
  await enviarEEsperarAData(page);
  await expect(confirmacao(page)).toContainText('o recurso seria aceito antes de');

  await confirmarNaJanela(page);
  await expect(caixa(page)).toBeFocused();
  await expect(confirmacao(page)).toContainText(
    'Confirme que quer publicar antes da data prevista.',
  );
  expect(api.pedidos).toHaveLength(0);
  await page.keyboard.press('Space');
  await expect(caixa(page)).toBeChecked();
  await confirmarNaJanela(page);

  await conferirAtoPublicado(page);
  expect(api.pedidos).toHaveLength(1);
});

test('Escape fecha a confirmação sem publicar e devolve o foco', async ({ page }) => {
  const api = await abrirAntesDoInicio(page);
  await abrirAConfirmacao(page);

  await page.keyboard.press('Escape');

  await expect(confirmacao(page)).toBeHidden();
  await expect(formulario(page)).toBeVisible();
  await expect(enviarFormulario(page)).toBeFocused();
  expect(api.pedidos).toHaveLength(0);
});

test('publicado por outra pessoa com o formulário aberto, mostra o ato e não publica', async ({
  page,
}) => {
  const api = await abrirAntesDoInicio(page);
  await publicarResultado(page).click();
  await preencherFormulario(page);
  api.publicarPorOutraPessoa();

  await acionarPeloTeclado(page, enviarFormulario(page));

  await expect(page.getByText(JA_PUBLICADO)).toBeVisible();
  await expect(formulario(page)).toBeHidden();
  await conferirAtoPublicado(page);
  expect(api.pedidos).toHaveLength(0);
});

/** Quanto o corpo da confirmação passa da largura dele: a conferência da página não o alcança. */
const transbordoDaConfirmacao = (page: Page) =>
  confirmacao(page)
    .locator('.uni-dialog__body')
    .evaluate((corpo) => corpo.scrollWidth - corpo.clientWidth);

for (const tema of ['light', 'dark', 'contrast'] as const) {
  test(`a confirmação antecipada cabe em 320 px e é acessível no tema ${tema}`, async ({
    page,
  }) => {
    await instalarPreferencia(page, tema);
    await abrirAntesDoInicio(page);
    await abrirAConfirmacao(page);

    await conferirTelaEmCadaLargura(page);
    await page.setViewportSize({ width: 320, height: 800 });

    await expect.poll(() => transbordoDaConfirmacao(page)).toBeLessThanOrEqual(1);
    const rotulo = confirmacao(page).locator('label').filter({ hasText: PERGUNTA });
    await rotulo.scrollIntoViewIfNeeded();
    await expect(rotulo).toBeInViewport({ ratio: 1 });
  });
}
