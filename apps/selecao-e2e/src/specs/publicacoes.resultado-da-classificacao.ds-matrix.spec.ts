import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { CONFIGURACAO_INCOMPLETA, SEM_CALCULO, abrirResultado } from '../support/api-do-resultado';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';

/**
 * Tela do resultado da classificação: o que falta para publicar, o documento que o sistema gera e
 * a publicação do resultado que o sistema não sabe calcular.
 */

async function conferirAcessibilidadeELargura(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  expect((await medirTransbordo(page)).documento).toBeLessThanOrEqual(1);
}

const titulo = (page: Page, nome: string) => page.getByRole('heading', { name: nome });

test.describe('Resultado da classificação @ds', () => {
  test('gera o documento pelo teclado e confere de novo', async ({ page }, testInfo) => {
    const pedidos = await abrirResultado(page, testInfo.project.name);
    await expect(page.getByText('O documento do resultado não foi gerado.')).toBeVisible();
    await expect(page.getByText('Nenhum documento foi gerado.')).toBeVisible();
    await conferirAcessibilidadeELargura(page);

    await page.getByRole('button', { name: 'Gerar documento' }).focus();
    await page.keyboard.press('Enter');

    await expect(titulo(page, 'Documento do resultado')).toBeFocused();
    await expect(page.getByText('Documento: Em geração.')).toBeVisible();
    await expect(page.getByText('Documento: Pronto.')).toBeVisible({ timeout: 15_000 });
    expect(pedidos.chavesDeGeracao).toHaveLength(1);
    await expect(page.getByText(/Anexo I – Classificação, parte 1 de 2/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Abrir anexo-i/ })).toBeVisible();
    await expect(page.getByText(/Esta conferência pode estar desatualizada/)).toBeVisible();

    await page.getByRole('button', { name: 'Conferir de novo' }).click();

    await expect(page.getByText('O cálculo e o documento não impedem a publicação')).toBeVisible();
    await conferirAcessibilidadeELargura(page);
  });

  test('não publica sem cálculo enquanto a confirmação não é marcada', async ({
    page,
  }, testInfo) => {
    const pedidos = await abrirResultado(page, testInfo.project.name, SEM_CALCULO);
    await expect(page.getByText('A regra deste processo não tem cálculo.')).toBeVisible();
    await conferirAcessibilidadeELargura(page);

    await page.getByRole('button', { name: 'Publicar o resultado' }).click();
    const formulario = page.getByRole('dialog');
    await expect(formulario.getByText('Resultado sem cálculo no sistema')).toBeVisible();
    await conferirAcessibilidadeELargura(page);
    await formulario.getByRole('button', { name: 'Publicar', exact: true }).click();

    const resumo = formulario.getByRole('alert').filter({ hasText: 'Falta completar o documento' });
    await expect(resumo).toBeFocused();
    await expect(
      formulario.getByRole('checkbox', { name: /sem o cálculo do sistema/ }),
    ).toHaveAttribute('aria-invalid', 'true');
    expect(pedidos.publicacoes).toEqual([]);
    await conferirAcessibilidadeELargura(page);
  });

  test('manda para a retificação quando a configuração está incompleta', async ({
    page,
  }, testInfo) => {
    await abrirResultado(page, testInfo.project.name, CONFIGURACAO_INCOMPLETA);

    await expect(page.getByText('Nenhuma fase diz como o resultado é calculado.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Retificar o edital' })).toHaveAttribute(
      'href',
      /\/retificacao$/,
    );
    await expect(page.getByRole('button', { name: 'Publicar o resultado' })).toHaveCount(0);
    await expect(titulo(page, 'Documento do resultado')).toHaveCount(0);
    await conferirAcessibilidadeELargura(page);
  });
});
