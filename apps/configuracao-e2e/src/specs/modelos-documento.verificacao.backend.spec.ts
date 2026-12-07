import { expect, test, type Page } from '@playwright/test';
import {
  abrirModelos,
  cadastrarModelo,
  prepararCenarioDoModelo,
  ROTA,
} from '../support/modelos-documento-reais';

interface ModeloComArquivos {
  arquivos: {
    situacao: { codigo: string; rotulo: string };
    mensagem: string | null;
    motivoDaRecusa: string | null;
  }[];
}

async function simularRecusa(pagina: Page, id: string): Promise<void> {
  let consultas = 0;
  await pagina.route(new RegExp(`/admin/modelos-documento/${id}$`), async (rota) => {
    const resposta = await rota.fetch();
    const modelo = (await resposta.json()) as ModeloComArquivos;
    const recusado = consultas++ > 0;
    modelo.arquivos[0].situacao = recusado
      ? { codigo: 'RECUSADO', rotulo: 'Recusado' }
      : { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' };
    modelo.arquivos[0].mensagem = recusado ? 'Envie outro arquivo.' : 'Arquivo em verificação.';
    modelo.arquivos[0].motivoDaRecusa = recusado ? 'PDF_COM_SENHA' : null;
    await rota.fulfill({ response: resposta, json: modelo });
  });
}

async function verificarRecusa(pagina: Page): Promise<void> {
  await expect(pagina.getByRole('status').filter({ hasText: 'Em verificação' })).toBeVisible();
  await expect(
    pagina.getByRole('status').filter({ hasText: 'Recusado Envie outro arquivo.' }),
  ).toBeVisible();
  await expect(pagina.getByRole('button', { name: 'Abrir arquivo PDF' })).toHaveCount(0);
  await expect(pagina.getByRole('button', { name: 'Retirar arquivo PDF' })).toHaveCount(0);
}

test.describe('Verificação do arquivo do modelo', () => {
  const preparo = prepararCenarioDoModelo();
  test('apresenta a recusa após a consulta', async ({ browser }) => {
    test.setTimeout(180_000);
    const pagina = await abrirModelos(browser, `${ROTA}/novo`);
    try {
      await cadastrarModelo(pagina, preparo.cenario());
      const id = preparo.identificar(pagina);
      expect(id).toBeTruthy();
      await simularRecusa(pagina, id as string);
      await pagina.reload();
      await verificarRecusa(pagina);
    } finally {
      await pagina.context().close();
    }
  });
});
