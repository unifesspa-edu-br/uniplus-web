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
import { cartaoDeImportacao } from '../support/passos-da-tela-de-notas-do-enem';

function retornoDoEnem(versao: string, quantidadeDeCampos: number, descricao: string) {
  const codigo = 'INEP_ENEM_RETORNO';
  return { codigo, versao, tipo: 'RETORNO', descricao, quantidadeDeCampos, hash: 'h'.repeat(64) };
}

/** Os dois formatos de retorno que a API oferece a partir do ENEM de 2024, com os nomes dela. */
const RETORNOS_DO_ENEM = [
  retornoDoEnem('v1', 20, 'Retorno do INEP com 20 campos, a partir da edição de 2024 do ENEM'),
  retornoDoEnem(
    'v2',
    16,
    'Retorno do INEP com 16 campos, sem data de nascimento, sexo, UF e município, a partir da edição de 2024 do ENEM',
  ),
];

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

  test('o cartão distingue quem faltou de quem não veio no arquivo', async ({ page }, testInfo) => {
    await abrirComEdicao(page, {
      lotes: [lote({ ocorrencias: null, totalDeInscritosAusentes: 1 })],
      inscricoesSemLinha: { ...json(inscricoesSemLinha()), headers: { 'X-Total-Count': '2' } },
    });
    await expect(page.locator('html')).toHaveAttribute(
      'data-theme',
      temaDoProject(testInfo.project.name),
    );
    const celula = cartaoDeImportacao(page).locator(
      'td[data-label="Faltaram à prova de alguma área"]',
    );
    await expect(celula).toBeVisible();
    await expect(celula).toHaveText('1');
    const semLinha = page.locator('sel-inscricoes-ainda-sem-linha');
    await expect(semLinha.getByText('Total de inscrições: 2')).toBeVisible();
    await expect(semLinha).toContainText(FERNANDA.nome);
    await expect(semLinha).toContainText(HELENA.nome);
    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    await page.setViewportSize({ width: 320, height: 720 });
    await expect(celula).toBeVisible();
    await expect(celula).toHaveText('1');
    const rotulo = await celula.evaluate((elemento) => {
      const estilo = getComputedStyle(elemento, '::before');
      return { texto: estilo.content, display: estilo.display, visibilidade: estilo.visibility };
    });
    expect(rotulo).toEqual({
      texto: '"Faltaram à prova de alguma área"',
      display: 'block',
      visibilidade: 'visible',
    });
    await expect(semLinha.getByText('Total de inscrições: 2')).toBeVisible();
    await expect(semLinha).toContainText(FERNANDA.nome);
    await expect(semLinha).toContainText(HELENA.nome);
    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('os dois formatos de retorno do ENEM não transbordam e não violam WCAG 2.1 AA', async ({
    page,
  }) => {
    await abrirComEdicao(page, { leiautes: { retorno: RETORNOS_DO_ENEM } });
    const importacao = cartaoDeImportacao(page);
    const campo = importacao.getByLabel('Leiaute do arquivo de retorno');
    await expect(campo).toHaveValue('');
    await expect(campo.locator('option')).toHaveText([
      'Selecione o leiaute',
      ...RETORNOS_DO_ENEM.map(({ descricao, versao }) => `${descricao} (${versao})`),
    ]);

    await campo.selectOption('INEP_ENEM_RETORNO|v2');
    await importacao.getByText('Orientações').click();
    for (const { descricao } of RETORNOS_DO_ENEM) {
      await expect(importacao.getByText(descricao, { exact: true })).toBeVisible();
    }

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
    for (const aba of [/^Faltaram à prova de alguma área/, /^Linhas sem inscrito/, /^Conflitos/]) {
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
