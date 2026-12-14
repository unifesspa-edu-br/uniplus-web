import { expect, test } from '@playwright/test';
import { chamarApi, entrarComoPersona } from '@uniplus/shared-e2e';
import { rascunhos } from '../fixtures/publicacao-do-rascunho';
import { escolherArquivo, prepararDocumento } from '../support/documento-da-importacao';
import {
  botaoCadastrarProcesso,
  dialogoDeCadastro,
} from '../support/cadastro-do-processo-do-rascunho';

const PESSOA = 'betina.neves';
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';

test('cadastra o processo importado e abre o assistente sem publicar', async ({ browser }) => {
  test.setTimeout(900_000);
  const documento = await prepararDocumento();
  const pagina = await entrarComoPersona(browser, APLICACAO, PESSOA, '/processo-seletivo');
  try {
    const resposta = await escolherArquivo(pagina, documento.texto);
    expect(resposta.status()).toBe(201);
    const { id } = (await resposta.json()) as { id: string };
    await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/rascunhos/${id}$`));
    await botaoCadastrarProcesso(pagina).click();
    const cadastro = pagina.waitForResponse(
      (item) =>
        new URL(item.url()).pathname === `${rascunhos}/${id}/cadastro` &&
        item.request().method() === 'POST',
    );
    await dialogoDeCadastro(pagina).getByRole('button', { name: 'Cadastrar', exact: true }).click();
    const resultado = await cadastro;
    expect(resultado.status(), await resultado.text()).toBe(201);
    expect(resultado.request().headers()['if-match']).toBeTruthy();
    expect(resultado.request().headers()['idempotency-key']).toBeTruthy();
    const processo = (await resultado.json()) as { id: string };
    await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/${processo.id}$`));
    await expect(
      pagina
        .getByRole('region', { name: 'Notificações do sistema' })
        .getByText('Processo cadastrado. Ele ainda não foi publicado.', { exact: true }),
    ).toBeVisible();
    expect((await chamarApi(PESSOA, 'GET', `${rascunhos}/${id}`)).status).toBe(404);
    const detalhe = await chamarApi<{ situacao: { codigo: string } }>(
      PESSOA,
      'GET',
      `/api/selecao/processos-seletivos/${processo.id}`,
    );
    expect(detalhe.status).toBe(200);
    expect(detalhe.corpo.situacao.codigo).toBe('RASCUNHO');
  } finally {
    await pagina.context().close();
  }
});
