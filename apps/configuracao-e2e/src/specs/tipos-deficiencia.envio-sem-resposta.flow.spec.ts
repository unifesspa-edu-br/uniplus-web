import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  abrirCadastro,
  mockApi,
  preencherCadastro,
} from '../support/escritas-dos-tipos-de-deficiencia';
import { campo } from '../support/passos-de-cadastro-simples';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/** A primeira resposta fica retida até o fim do teste: para a tela, o servidor nunca respondeu. */
const RESPOSTAS = [{ status: 201 }, { status: 201, corpo: 'novo-id' }];

async function enviarCadastroPreenchido(page: Page): Promise<Locator> {
  const drawer = await abrirCadastro(page);
  await preencherCadastro(drawer);
  await drawer.getByRole('button', { name: 'Criar tipo' }).click();
  return drawer;
}

async function verificarEnvioEmCurso(drawer: Locator): Promise<void> {
  const salvar = drawer.getByRole('button', { name: 'Salvando...' });
  await expect(salvar).toHaveAttribute('aria-busy', 'true');
  await expect(drawer.locator('.sr-only[role="status"]')).toHaveText(
    'Salvando tipo de deficiência.',
  );
  await expect(drawer.getByRole('alert')).toHaveCount(0);
}

async function verificarAvisoSemResposta(drawer: Locator): Promise<void> {
  const aviso = drawer.getByRole('alert');
  await expect(aviso.locator('.alert__title')).toHaveText('Sem resposta do servidor');
  await expect(aviso.locator('.alert__msg')).toHaveText(
    'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
  );
}

async function verificarPreenchimentoMantido(drawer: Locator): Promise<void> {
  await expect(campo(drawer, 'nome')).toHaveValue('Auditiva');
  await expect(campo(drawer, 'codigo')).toHaveValue('AUDITIVA');
  await expect(campo(drawer, 'descricao')).toHaveValue('Perda auditiva');
  const salvar = drawer.getByRole('button', { name: 'Criar tipo' });
  await expect(salvar).toBeEnabled();
  await expect(salvar).not.toHaveAttribute('aria-disabled', 'true');
}

async function verificarAcessibilidade(page: Page): Promise<void> {
  const { violations } = await runAxeWcagAA(page);
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

test.describe('Tipo de deficiência — envio sem resposta do servidor', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
    await page.clock.install();
  });

  test('após 60 segundos avisa sem afirmar que falhou, mantém o preenchimento e reenvia o mesmo pedido', async ({
    page,
  }) => {
    const { liberar, envios, chaves, corpos } = await mockApi(page, RESPOSTAS, 'com-o-item');
    const drawer = await enviarCadastroPreenchido(page);
    await expect.poll(() => envios).toEqual(['POST']);

    await page.clock.fastForward('00:50');
    await verificarEnvioEmCurso(drawer);
    await page.clock.fastForward('00:11');
    await verificarAvisoSemResposta(drawer);
    await verificarPreenchimentoMantido(drawer);
    await verificarAcessibilidade(page);

    await drawer.getByRole('button', { name: 'Criar tipo' }).click();
    liberar(1);
    await expect(drawer).toBeHidden();
    await expect(
      page.getByTestId('notification-host-title').filter({ hasText: 'Tipo de deficiência criado' }),
    ).toBeVisible();
    expect(envios).toEqual(['POST', 'POST']);
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).toBe(chaves[0]);
    expect(corpos[1]).toEqual(corpos[0]);
    liberar(0);
  });
});
