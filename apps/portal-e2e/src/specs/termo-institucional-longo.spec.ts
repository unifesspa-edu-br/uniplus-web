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
