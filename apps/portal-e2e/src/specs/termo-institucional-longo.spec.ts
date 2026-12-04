import { expect, test } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { abrirDemonstracao } from '../support/demonstracao-do-texto';
import { capturarEmFatias } from '../support/capturas-em-fatias';
import { termosInstitucionais } from '../support/termos-institucionais';

for (const termo of termosInstitucionais) {
  for (const largura of [320, 390, 1280, 1920]) {
    test(`${termo.nome} em ${largura}px`, async ({ page }, info) => {
      await page.setViewportSize({ width: largura, height: 720 });
      await abrirDemonstracao(page, termo.texto);
      expect((await runAxeWcagAA(page)).violations).toEqual([]);
      await assertReflowContract(page);
      await capturarEmFatias(page, info, termo.nome.replaceAll(/[^a-z0-9]+/g, '-'), largura);
      await page.emulateMedia({ media: 'print' });
      const icones = page.locator('ui-texto-formatado .destaque svg');
      await expect(icones).toHaveCount(4);
      for (const icone of await icones.all()) {
        const medida = await icone.evaluate((el) => ({
          caixa: el.getBoundingClientRect().toJSON(),
          mascara: getComputedStyle(el).maskImage,
        }));
        expect(medida.caixa.width * medida.caixa.height).toBeGreaterThan(0);
        expect(medida.mascara).toBe('none');
      }
    });
  }
}

for (const termo of termosInstitucionais) {
  for (const largura of [320, 390]) {
    test(`${termo.nome}: rótulos acessíveis em ${largura}px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 720 });
      await abrirDemonstracao(page, termo.texto);
      const tabela = page.locator('ui-texto-formatado table').last();
      const celulas = tabela.locator('tbody td');
      await expect(celulas).toHaveCount(2);
      await expect(celulas.nth(0)).toHaveAttribute('data-label', 'Item');
      await expect(celulas.nth(1)).toHaveAttribute('data-label', 'Descrição');
      await expect(tabela.getByRole('cell', { name: /Item\s+Exemplo/i })).toHaveCount(1);
      await expect(tabela.getByRole('cell', { name: /Descrição\s+Conteúdo/i })).toHaveCount(1);
    });
  }
}
