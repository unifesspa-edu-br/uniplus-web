import { expect, test } from '@playwright/test';
import { prepararARevisao } from '../support/api-da-revisao';
import { semViolacaoNemTransbordo } from '../support/medicoes-do-passo';
import {
  conferirOrdem,
  prepararAnexos,
  registrarEstado,
  trocarPeloTeclado,
} from '../support/ordem-dos-anexos';

test.use({ viewport: { width: 3840, height: 2160 } });

test('troca pelo teclado em 4K nos temas claro e escuro', async ({ page }, info) => {
  for (const tema of ['light', 'dark'] as const) {
    const pagina = await page.context().newPage();
    await prepararARevisao(pagina, `ds-4k-${tema}`);
    const envios = await prepararAnexos(pagina);
    await conferirOrdem(pagina, ['cronograma.pdf', 'formulario.pdf']);
    await registrarEstado(pagina, info, `lista-inicial-${tema}`);
    await trocarPeloTeclado(pagina, envios);
    expect(envios.lista.map((anexo) => anexo.nomeArquivo)).toEqual([
      'formulario.pdf',
      'cronograma.pdf',
    ]);
    await registrarEstado(pagina, info, `ordem-alterada-${tema}`);
    await semViolacaoNemTransbordo(pagina);
    await pagina.close();
  }
});
