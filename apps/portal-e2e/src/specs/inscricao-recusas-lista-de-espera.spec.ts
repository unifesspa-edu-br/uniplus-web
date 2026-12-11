import { irAoUltimoPasso } from '../support/passos-da-inscricao';
import { expect, test } from '@playwright/test';
import {
  abrirListaSimulada,
  CABECALHOS_DA_API,
  FISICA,
  PERGUNTA,
} from '../support/lista-de-espera-simulada';

const recusas = [
  ['lista_de_espera_nao_prevista', 'O edital não pede a indicação do curso da lista de espera.'],
  [
    'lista_de_espera_fora_das_opcoes',
    'O curso da lista de espera não está entre as opções escolhidas.',
  ],
] as const;

for (const [codigo, mensagem] of recusas) {
  test(`mostra a recusa ${codigo} junto à pergunta e focaliza a resposta`, async ({ page }) => {
    await abrirListaSimulada(page);
    await page.route(/\/inscricao\/envio$/, (rota) => {
      if (rota.request().method() === 'OPTIONS')
        return rota.fulfill({ status: 204, headers: CABECALHOS_DA_API });
      const code = `uniplus.selecao.inscricao.${codigo}`;
      return rota.fulfill({
        status: 422,
        headers: CABECALHOS_DA_API,
        contentType: 'application/problem+json',
        json: {
          type: 'about:blank',
          title: mensagem,
          status: 422,
          code,
          traceId: '',
          errors: [{ field: 'ofertaCursoListaDeEsperaId', code, message: mensagem }],
        },
      });
    });
    const grupo = page.getByRole('radiogroup', { name: PERGUNTA });
    const opcao = grupo.getByRole('radio', { name: `Apenas ${FISICA}` });
    await grupo.getByText(`Apenas ${FISICA}`, { exact: true }).click();
    await irAoUltimoPasso(page);
    await page.getByRole('button', { name: 'Enviar inscrição' }).click();
    await expect(grupo).toContainText(mensagem);
    await expect(grupo).toHaveAccessibleDescription(
      new RegExp(mensagem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    );
    await expect(opcao).toBeFocused();
  });
}
