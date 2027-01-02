import { expect, test } from '@playwright/test';
import {
  assertReflowContract,
  assertTextSpacingResilience,
  runAxeWcagAA,
  SENHA_DAS_PERSONAS,
} from '@uniplus/shared-e2e';
import { resetPasswords } from '../support/keycloak-login';
import {
  simularAceiteDoTermo,
  TITULO_DA_FALHA_SIMULADA,
  DETALHE_DA_FALHA_SIMULADA,
} from '../support/aceite-do-termo-simulado';
import {
  aceitar,
  capturar,
  capturarTrechosDoTermo,
  capturarTelaBaixa,
  conferirAceitePeloTeclado,
  CONTINUAR,
  entrar,
  janela,
  ORDEM_DO_TERMO,
  conferirVoltaDoFoco,
  guardarFocoAnterior,
  conferirFocoRestaurado,
} from '../support/passos-do-aceite-do-termo';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
} from '../support/preferencia-de-acessibilidade';
import { abrirNavegacao } from '../support/topo-do-portal';

test.beforeAll(async () => {
  await resetPasswords([{ username: 'candidato', password: SENHA_DAS_PERSONAS }]);
});

test('apresenta o termo e atende às verificações de acessibilidade', async ({ page }, info) => {
  await simularAceiteDoTermo(page);
  await entrar(page);
  await capturar(page, info, 'aberta');
  await capturarTrechosDoTermo(page, info);
  await assertReflowContract(page);
  await assertTextSpacingResilience(page);
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
});

test('expõe a ordem na árvore de acessibilidade', async ({ page }) => {
  await simularAceiteDoTermo(page);
  await entrar(page);
  await expect(janela(page)).toMatchAriaSnapshot(ORDEM_DO_TERMO);
});

test('exige a caixa marcada e associa o erro ao campo', async ({ page }, info) => {
  const simulacao = await simularAceiteDoTermo(page);
  await entrar(page);
  await janela(page).getByRole('button', { name: 'Aceitar e continuar' }).click();
  const caixa = janela(page).getByRole('checkbox');
  await expect(caixa).toHaveAttribute('aria-invalid', 'true');
  await expect(caixa).toHaveAttribute('aria-describedby', /.+/);
  await expect(caixa).toHaveAccessibleDescription('Erro: Marque o aceite do termo para continuar.');
  const erro = janela(page).getByText('Erro: Marque o aceite do termo para continuar.');
  await expect(erro).toBeVisible();
  await expect(erro).toBeInViewport();
  expect(simulacao.chaves).toHaveLength(0);
  await capturar(page, info, 'caixa-sem-marcar-com-erro');
});

test('aceita o termo e fecha a janela', async ({ page }) => {
  await simularAceiteDoTermo(page);
  await entrar(page);
  await aceitar(page);
  await expect(janela(page)).toHaveCount(0);
});

test('reapresenta a versão alterada sem marcar o aceite', async ({ page }, info) => {
  const simulacao = await simularAceiteDoTermo(page, 'alterado');
  await entrar(page);
  await aceitar(page);
  await expect(janela(page).locator('.uni-dialog__body [aria-live]')).toContainText(
    'O termo mudou',
  );
  await expect(janela(page).getByRole('checkbox')).not.toBeChecked();
  await expect(janela(page).getByRole('region', { name: /versão 2/ })).toBeVisible();
  await capturar(page, info, 'versao-alterada-com-aviso');
  await aceitar(page);
  await expect(janela(page)).toHaveCount(0);
  expect(simulacao.chaves[1]).not.toEqual(simulacao.chaves[0]);
});

test('fecha quando o aceite já foi resolvido', async ({ page }) => {
  await simularAceiteDoTermo(page, 'resolvido');
  await entrar(page);
  await aceitar(page);
  await expect(janela(page)).toHaveCount(0);
});

test('repete uma falha de envio com a mesma chave', async ({ page }) => {
  const simulacao = await simularAceiteDoTermo(page, 'falha');
  await entrar(page);
  await aceitar(page);
  await expect(janela(page).getByRole('alert')).toContainText(TITULO_DA_FALHA_SIMULADA);
  await expect(janela(page).getByRole('alert')).not.toContainText(DETALHE_DA_FALHA_SIMULADA);
  await janela(page).getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(janela(page)).toHaveCount(0);
  expect(simulacao.chaves).toHaveLength(2);
  expect(simulacao.chaves[0]).toBeTruthy();
  expect(simulacao.chaves[1]).toBe(simulacao.chaves[0]);
});

test('mostra indisponibilidade ao falhar a reconsulta', async ({ page }, info) => {
  const simulacao = await simularAceiteDoTermo(page, 'alterado');
  await entrar(page);
  simulacao.falharLeitura = true;
  await aceitar(page);
  await expect(janela(page).getByRole('alert')).toContainText('Não foi possível carregar o termo.');
  await capturar(page, info, 'indisponivel');
  simulacao.falharLeitura = false;
  await janela(page).getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(janela(page).getByRole('checkbox')).toBeVisible();
});

test('continuar sem fecha e não reabre ao navegar', async ({ page }) => {
  await simularAceiteDoTermo(page);
  await entrar(page);
  await janela(page).getByRole('button', { name: CONTINUAR }).click();
  await expect(janela(page)).toHaveCount(0);
  await (await abrirNavegacao(page)).getByRole('link', { name: 'Editais' }).click();
  await expect(page).toHaveURL(/\/processos/);
  await expect(janela(page)).toHaveCount(0);
});

test('mantém o termo acessível com contraste e largura equivalente ao zoom de 200%', async ({
  page,
}) => {
  const preferencia = { tema: 'contrast', fonte: 'default' } as const;
  await page.setViewportSize({ width: 640, height: 720 });
  await instalarPreferencia(page, preferencia);
  await simularAceiteDoTermo(page);
  await entrar(page);
  await conferirPreferenciaAplicada(page, preferencia);
  await assertReflowContract(page);
  await assertTextSpacingResilience(page);
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
});

test('o teclado percorre e aceita o termo', async ({ page }) => {
  await simularAceiteDoTermo(page);
  await entrar(page);
  const dialogo = janela(page);
  await conferirVoltaDoFoco(page);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(dialogo.getByRole('checkbox')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(dialogo.getByRole('checkbox')).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(dialogo.getByRole('button', { name: 'Aceitar e continuar' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialogo).toHaveCount(0);
});

test('Esc dispensa o termo e devolve o foco', async ({ page }) => {
  await guardarFocoAnterior(page);
  await simularAceiteDoTermo(page);
  await entrar(page);
  const fechar = janela(page).getByRole('button', { name: 'Fechar' });
  await expect(fechar).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(janela(page)).toHaveCount(0);
  await conferirFocoRestaurado(page);
});

for (const tamanho of [
  { width: 320, height: 568 },
  { width: 1280, height: 600 },
]) {
  test(`permite alcançar o aceite em ${tamanho.width}×${tamanho.height}`, async ({
    page,
  }, info) => {
    await page.setViewportSize(tamanho);
    await simularAceiteDoTermo(page);
    await entrar(page);
    await capturarTelaBaixa(page, info);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await conferirAceitePeloTeclado(page);
  });
}
