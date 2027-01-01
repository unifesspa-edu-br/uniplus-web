import { expect, test, type Page } from '@playwright/test';
import {
  CONTEUDO_DO_RECURSO,
  CONTRACHEQUE_REENVIADO,
  IDENTIDADE_REENVIADA,
  RECUSA_DO_PARECER,
  URL_DO_REEXAME,
  DOC_DE_IDENTIDADE,
  DOC_DO_CONTRACHEQUE,
} from '../fixtures/reexame-de-recurso';
import { abrirListaDaVotacao } from '../support/tela-da-votacao';
import { abrirLista as abrirListaDaPreAnalise } from '../support/tela-da-pre-analise';
import {
  TEXTO_DA_DECISAO,
  decidir,
  documento,
  recusarDocumento,
} from '../support/tela-do-parecer-dos-documentos';
import {
  REEXAME_CONCLUIDO,
  abrirListaComReexame,
  abrirPaginaDoReexame,
  avisoDeRegistro,
  botaoDeConcluir,
  esperarDocumentos,
  linkDoReexame,
  tabelaDosReexames,
  tituloDosReexames,
} from '../support/tela-do-reexame-de-recurso';

const DADOS_PESSOAIS = /Leandro|Marlene|2027000|Pessoa Candidata/;

/** Os endereços que a página pediu, sem contar a consulta prévia do navegador. */
function pedidosDaPagina(page: Page, metodo: string, trecho: string): string[] {
  const vistos: string[] = [];
  page.on('request', (pedido) => {
    if (pedido.method() === metodo && pedido.url().includes(trecho)) vistos.push(pedido.url());
  });
  return vistos;
}

async function decidirOsDois(page: Page): Promise<void> {
  await decidir(page, IDENTIDADE_REENVIADA, 'Aceito');
  await recusarDocumento(page, CONTRACHEQUE_REENVIADO);
}

async function conferirSemDadosPessoais(page: Page): Promise<void> {
  expect(decodeURIComponent(page.url())).not.toMatch(DADOS_PESSOAIS);
  expect(await page.title()).not.toMatch(DADOS_PESSOAIS);
  const armazenado = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  expect(armazenado).not.toMatch(DADOS_PESSOAIS);
}

test.describe('Análise documental: reexame do documento reenviado', () => {
  test('da lista da banca ao reexame concluído, e a lista é lida de novo na volta', async ({
    page,
  }) => {
    const servidor = await abrirListaComReexame(page);
    await expect(tituloDosReexames(page)).toBeVisible();
    await expect(page.getByRole('table', { name: 'Cadastros da banca' })).toBeVisible();

    await linkDoReexame(page).click();
    await expect(page).toHaveURL(new RegExp(`${URL_DO_REEXAME}$`));
    await expect(page.getByText('O reexame não decide o recurso.')).toBeVisible();
    await expect(documento(page, IDENTIDADE_REENVIADA)).toContainText(RECUSA_DO_PARECER);
    await decidirOsDois(page);
    await botaoDeConcluir(page).click();

    await expect(avisoDeRegistro(page)).toBeVisible();
    await expect(page.getByText(REEXAME_CONCLUIDO)).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('seguiu para julgamento');
    await expect(botaoDeConcluir(page)).toHaveCount(0);
    const [envio] = servidor.pedidos('POST', '/conclusao');
    expect(envio.cabecalhos['idempotency-key']).toBeTruthy();
    expect(envio.corpo).toMatchObject({
      itens: [
        { itemId: DOC_DE_IDENTIDADE.itemId, resultado: 'ACEITO' },
        { itemId: DOC_DO_CONTRACHEQUE.itemId, resultado: 'NAO_ACEITO', texto: TEXTO_DA_DECISAO },
      ],
    });

    await page.getByRole('link', { name: 'Voltar aos cadastros da banca' }).click();
    await expect(tabelaDosReexames(page).getByRole('cell', { name: 'Concluído' })).toBeVisible();
    expect(servidor.pedidos('GET', '/reexames-de-recurso')).toHaveLength(2);
  });

  test('um segundo acionamento de concluir não envia outro pedido', async ({ page }) => {
    const envios = pedidosDaPagina(page, 'POST', '/conclusao');
    const servidor = await abrirPaginaDoReexame(page);
    await esperarDocumentos(page);
    await decidirOsDois(page);
    const liberar = servidor.reterAConclusao();

    await botaoDeConcluir(page).click();
    await expect(botaoDeConcluir(page)).toHaveAccessibleDescription(
      'Aguarde a conclusão do reexame terminar.',
    );
    await botaoDeConcluir(page).press('Enter');
    liberar();

    await expect(page.getByText(REEXAME_CONCLUIDO)).toBeVisible();
    expect(envios).toHaveLength(1);
  });

  test('não mostra nem lê o conteúdo do recurso', async ({ page }) => {
    const servidor = await abrirPaginaDoReexame(page);
    await esperarDocumentos(page);

    for (const texto of Object.values(CONTEUDO_DO_RECURSO)) {
      await expect(page.getByRole('main')).not.toContainText(texto);
    }
    const doRecurso = servidor.recebidos.filter((p) => /julgamento|\/recursos\b/.test(p.caminho));
    expect(doRecurso).toEqual([]);
  });

  test('nada pessoal vai ao endereço, ao título, ao armazenamento nem ao console', async ({
    page,
  }) => {
    const mensagens: string[] = [];
    page.on('console', (mensagem) => mensagens.push(mensagem.text()));
    await abrirListaComReexame(page);
    await conferirSemDadosPessoais(page);

    await linkDoReexame(page).click();
    await esperarDocumentos(page);
    await conferirSemDadosPessoais(page);
    await decidirOsDois(page);
    await botaoDeConcluir(page).click();
    await expect(page.getByText(REEXAME_CONCLUIDO)).toBeVisible();

    await conferirSemDadosPessoais(page);
    expect(mensagens.filter((texto) => DADOS_PESSOAIS.test(texto))).toEqual([]);
  });

  for (const [banca, abrir] of [
    ['de pré-análise', abrirListaDaPreAnalise],
    ['que decide por votação', abrirListaDaVotacao],
  ] as const) {
    test(`na banca ${banca}, a seção não aparece nem é pedida`, async ({ page }) => {
      const pedidos = pedidosDaPagina(page, 'GET', '/reexames-de-recurso');

      await abrir(page);

      await expect(page.getByRole('table')).toBeVisible();
      await expect(tituloDosReexames(page)).toHaveCount(0);
      expect(pedidos).toEqual([]);
    });
  }
});
