import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { ampliarPara200PorCento } from '../support/ampliacao';
import {
  ARQUIVOS_GERADOS,
  CONFIGURACAO_INCOMPLETA,
  DOCUMENTO_PRONTO,
  SEM_CALCULO,
  SEM_PERMISSAO_DE_BAIXAR,
  abrirResultado,
  recusarUmaVez,
} from '../support/api-do-resultado';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';

/**
 * Tela do resultado da classificação: o que falta para publicar, o documento que o sistema gera e
 * o download para assinar.
 */
const [PRIMEIRO, SEGUNDO] = ARQUIVOS_GERADOS;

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
    const paraAssinar = page.getByRole('region', { name: 'Arquivos para assinar' });
    await expect(paraAssinar.getByText(/Anexo I – Classificação, parte 1 de 2/)).toBeVisible();
    await expect(page.getByRole('button', { name: `Baixar ${PRIMEIRO}` })).toBeVisible();
    await expect(page.getByText(/Esta conferência pode estar desatualizada/)).toBeVisible();

    await page.getByRole('button', { name: 'Conferir de novo' }).click();

    const liberado = page.getByText('O cálculo e o documento não impedem a publicação', {
      exact: true,
    });
    await expect(liberado).toBeVisible();
    await conferirAcessibilidadeELargura(page);
  });

  test('não oferece gerar o resultado que o sistema não calcula', async ({ page }, testInfo) => {
    await abrirResultado(page, testInfo.project.name, SEM_CALCULO);

    await expect(page.getByText('A regra deste processo não tem cálculo.')).toBeVisible();
    await expect(titulo(page, 'Documento do resultado')).toHaveCount(0);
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
    await expect(titulo(page, 'Documento do resultado')).toHaveCount(0);
    await conferirAcessibilidadeELargura(page);
  });

  test('mostra como assinar antes de baixar, com quem assina em ordem', async ({
    page,
  }, testInfo) => {
    await abrirResultado(page, testInfo.project.name, DOCUMENTO_PRONTO);

    const orientacao = page.getByRole('region', { name: 'Como assinar' });
    await expect(orientacao.getByText(/sempre sobre o\s+último arquivo assinado/)).toBeVisible();
    await expect(orientacao.getByRole('listitem').filter({ hasText: /^\s*\dº:/ })).toHaveText([
      '1º: Marlene Teste',
      '2º: Diogo Teste',
    ]);
    const baixar = page.getByRole('button', { name: `Baixar ${PRIMEIRO}` });
    await expect(baixar).toHaveAttribute('aria-describedby', 'resultado-como-assinar');
    const antes = await orientacao.boundingBox();
    expect(antes?.y).toBeLessThan((await baixar.boundingBox())?.y ?? 0);
    await conferirAcessibilidadeELargura(page);

    await ampliarPara200PorCento(page);
    await conferirAcessibilidadeELargura(page);
  });

  test('baixa todos os arquivos, um depois do outro', async ({ page }, testInfo) => {
    await abrirResultado(page, testInfo.project.name, DOCUMENTO_PRONTO);
    const nomes: string[] = [];
    page.on('download', (download) => nomes.push(download.suggestedFilename()));

    await page.getByRole('button', { name: 'Baixar todos' }).focus();
    await page.keyboard.press('Enter');

    await expect(page.getByText('Baixando 1 de 2…')).toBeVisible();
    await expect.poll(() => nomes).toEqual([PRIMEIRO, SEGUNDO]);
    await expect(
      page.getByText('Foram pedidos 2 arquivos. Confira se os 2 estão na sua pasta de downloads.'),
    ).toBeVisible();
    await conferirAcessibilidadeELargura(page);
  });

  test('para na recusa, leva o foco ao motivo e continua dali', async ({ page }, testInfo) => {
    await abrirResultado(page, testInfo.project.name, DOCUMENTO_PRONTO);
    await recusarUmaVez(page, 2);
    const nomes: string[] = [];
    page.on('download', (download) => nomes.push(download.suggestedFilename()));

    await page.getByRole('button', { name: 'Baixar todos' }).click();

    const recusa = page.getByRole('alert').filter({ hasText: 'Não foi possível baixar' });
    await expect(recusa).toContainText(`${SEGUNDO}: O arquivo não está mais disponível`);
    await expect(recusa.locator('xpath=ancestor::*[@tabindex="-1"][1]')).toBeFocused();
    expect(nomes).toEqual([PRIMEIRO]);
    await conferirAcessibilidadeELargura(page);

    await page.getByRole('button', { name: 'Continuar o download' }).click();
    await expect.poll(() => nomes).toEqual([PRIMEIRO, SEGUNDO]);
    await expect(recusa).toHaveCount(0);
  });

  test('diz por que a conta não baixa os arquivos', async ({ page }, testInfo) => {
    await abrirResultado(page, testInfo.project.name, SEM_PERMISSAO_DE_BAIXAR);

    await expect(page.getByText(/Você não tem acesso ao conteúdo desta lista/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Baixar/ })).toHaveCount(0);
    await conferirAcessibilidadeELargura(page);
  });
});
