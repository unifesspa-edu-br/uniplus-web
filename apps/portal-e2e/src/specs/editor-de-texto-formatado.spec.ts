import { expect, test, type Page } from '@playwright/test';
import {
  assertReflowContract,
  assertTextSpacingResilience,
  runAxeWcagAA,
} from '@uniplus/shared-e2e';
import { abrirEditor, colarTexto } from '../support/demonstracao-do-editor';
import { capturarEmFatias } from '../support/capturas-em-fatias';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
} from '../support/preferencia-de-acessibilidade';
const termoLongo = `# Termo de participação

A instituição apresenta as condições para participação no programa. Cada pessoa deve ler as orientações e acompanhar os comunicados publicados pela equipe responsável.

## Compromissos

- Manter os dados atualizados e informar alterações necessárias.
- Respeitar os prazos e as regras de convivência.
- Consultar os canais oficiais quando houver dúvidas.

## Proteção das informações

Os dados fornecidos serão usados para organizar as atividades e manter a comunicação com participantes. O acesso às informações será limitado às pessoas responsáveis pelo atendimento.

A participação pressupõe a leitura das condições acima. As orientações podem ser revistas para melhorar o atendimento e serão comunicadas pelos canais oficiais.
`.repeat(4);

const casos = [
  { nome: 'vazio', texto: '' },
  { nome: 'termo-longo', texto: termoLongo },
  { nome: 'marcacao-nao-aceita', texto: '<b>Texto não aceito</b>' },
];

for (const tema of ['light', 'dark', 'contrast'] as const) {
  for (const largura of [320, 390, 1280, 1920]) {
    for (const caso of casos) {
      test(`${caso.nome}: ${tema} em ${largura}px`, async ({ page }, info) => {
        const preferencia = { tema, fonte: 'default' } as const;
        await page.setViewportSize({ width: largura, height: 720 });
        await instalarPreferencia(page, preferencia);
        await abrirEditor(page);
        await conferirPreferenciaAplicada(page, preferencia);
        await prepararCaso(page, caso);
        expect((await runAxeWcagAA(page)).violations).toEqual([]);
        await assertReflowContract(page);
        await capturarEmFatias(page, info, `editor-${caso.nome}-${tema}`, largura);
      });
    }
  }
}

for (const tema of ['light', 'dark'] as const) {
  for (const largura of [390, 1280]) {
    test(`aba Visualizar: ${tema} em ${largura}px`, async ({ page }, info) => {
      const preferencia = { tema, fonte: 'default' } as const;
      await page.setViewportSize({ width: largura, height: 720 });
      await instalarPreferencia(page, preferencia);
      await abrirEditor(page);
      await colarTexto(page, termoLongo);
      await page.getByRole('tab', { name: 'Visualizar' }).click();
      await expect(page.getByRole('tabpanel', { name: 'Visualizar' })).toBeVisible();
      expect((await runAxeWcagAA(page)).violations).toEqual([]);
      await assertReflowContract(page);
      await capturarEmFatias(page, info, `editor-visualizar-${tema}`, largura);
    });
  }
}

test('reflow em 640 px, equivalente ao zoom de 200%', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await abrirEditor(page);
  await colarTexto(page, termoLongo);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await assertReflowContract(page);
});

async function abrirComTextoAmpliado(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await abrirEditor(page);
  await colarTexto(page, termoLongo);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
}

test('reflow com texto ampliado a 200%', async ({ page }) => {
  await abrirComTextoAmpliado(page);
  await assertReflowContract(page);
  for (const seletor of ['.portal-scroll', '.editor-de-texto-formatado']) {
    const tamanho = await page.locator(seletor).evaluate((el) => [el.scrollWidth, el.clientWidth]);
    expect(tamanho[0]).toBeLessThanOrEqual(tamanho[1]);
  }
});

test('espaçamento com texto ampliado a 200%', async ({ page }) => {
  await abrirComTextoAmpliado(page);
  await assertTextSpacingResilience(page);
  await expect(page.getByRole('textbox', { name: 'Texto do termo' })).toBeVisible();
});

test('retorna o foco ao editor com texto ampliado a 200%', async ({ page }) => {
  await abrirComTextoAmpliado(page);
  await page.getByRole('button', { name: 'Negrito' }).click();
  await expect(page.getByRole('textbox', { name: 'Texto do termo' })).toBeFocused();
});

async function prepararCaso(page: Page, caso: { nome: string; texto: string }): Promise<void> {
  if (caso.texto) await colarTexto(page, caso.texto);
  if (caso.nome === 'marcacao-nao-aceita')
    await expect(page.locator('.alert--warning')).toBeVisible();
}
