import { expect, test } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  FERNANDA,
  HELENA,
  KEVIN,
  retornoComConflito,
  retornoSemUmInscrito,
} from '../fixtures/arquivo-do-inep-sintetico';
import { envio } from '../fixtures/envio-em-partes-do-enem';
import { ROTA_DA_TELA, lote, json, problema, simularApi } from '../fixtures/notas-do-enem';
import {
  abrirComEdicao,
  escolherLeiauteDeRetorno,
  transbordo,
  identificadoresDe,
} from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';
import { inscricoesSemLinha } from '../fixtures/inscricoes-sem-linha-do-enem';

/**
 * Matriz do Uni+ DS para a tela de notas do ENEM, de 320 px a TV e nos temas claro, escuro e de
 * contraste. O nome do processo e os números de inscrição são longos por natureza, e a fixture os
 * usa assim para não medir uma tela mais estreita do que a do operador. Cada estado monta um
 * layout próprio, então cada um é medido e passa pelo axe.
 */
test.describe('Notas do ENEM — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('o estado inicial não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComEdicao(page);

    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('o resultado com ocorrências não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComEdicao(page, {
      lotes: [lote({ ocorrencias: null })],
      envios: [envio()],
      inscricoesSemLinha: { ...json(inscricoesSemLinha()), headers: { 'X-Total-Count': '2' } },
    });
    await escolherLeiauteDeRetorno(page);
    await page.locator('input[type="file"]').setInputFiles({
      name: 'retorno-inep-2025-com-um-nome-de-arquivo-bem-longo-para-medir.txt',
      mimeType: 'text/plain',
      buffer: retornoComConflito([FERNANDA, KEVIN, HELENA], HELENA),
    });
    await page.getByRole('button', { name: 'Importar notas' }).click();
    await expect(page.getByRole('heading', { name: 'Resultado da importação' })).toBeVisible();

    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);

    await page.getByRole('button', { name: /^Ver ocorrências/ }).click();
    for (const aba of [/^Ausentes/, /^Linhas sem inscrito/, /^Conflitos/]) {
      await page.getByRole('tab', { name: aba }).click();
      expect(await transbordo(page)).toBe(false);
      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    }
  });

  test('a recusa não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComEdicao(page, {
      importar: problema(
        422,
        'arquivo_fora_do_leiaute',
        'Arquivo fora do leiaute',
        'Linha 1, coluna 21.',
      ),
    });
    await escolherLeiauteDeRetorno(page);
    await page.locator('input[type="file"]').setInputFiles({
      name: 'retorno.txt',
      mimeType: 'text/plain',
      buffer: retornoSemUmInscrito([FERNANDA, KEVIN, HELENA], HELENA),
    });
    await page.getByRole('button', { name: 'Importar notas' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Arquivo recusado' })).toBeVisible();

    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  /** O estado de erro que o CI reproduz: a API fora do ar, medido em 320 px com texto e ação empilhados. */
  test('a leitura que falha não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await simularApi(page, { semApi: true });
    await page.goto(ROTA_DA_TELA);
    await expect(
      page.getByRole('alert').filter({ hasText: 'Não foi possível carregar' }),
    ).toBeVisible();

    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('mantém um único landmark main', async ({ page }) => {
    await abrirComEdicao(page);

    await expect(page.getByRole('main')).toHaveCount(1);
  });
});
