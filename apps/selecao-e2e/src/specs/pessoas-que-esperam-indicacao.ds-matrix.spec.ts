import { expect, test } from '@playwright/test';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import {
  TEXTO_DA_FALHA,
  TEXTO_DA_QUANTIDADE,
  abrirComResumo,
  resumoSimulado,
} from '../support/pessoas-que-esperam-indicacao';
import { medirTransbordoHorizontal } from '../support/rolagem-do-editor';
import { instalarPreferencia, temaDoProject } from '../support/tema';

test.describe('Pessoas que esperam indicação da banca — matriz DS @ds', () => {
  for (const falha of [false, true]) {
    test(`a 320 px, ${falha ? 'a falha' : 'a quantidade'} atende axe e não transborda`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width: 320, height: 720 });
      await instalarPreferencia(page, temaDoProject(testInfo.project.name));
      const servidor = resumoSimulado();
      servidor.falha = falha;
      await abrirComResumo(page, servidor, { indicar: true });
      const mensagem = page.getByText(falha ? TEXTO_DA_FALHA : TEXTO_DA_QUANTIDADE);
      await mensagem.scrollIntoViewIfNeeded();
      await expect(mensagem).toBeInViewport();
      await conferirAcessibilidadeDaTela(page);
      expect(await medirTransbordoHorizontal(page)).toEqual({ documento: 0, areaDeTrabalho: 0 });
    });
  }
});
