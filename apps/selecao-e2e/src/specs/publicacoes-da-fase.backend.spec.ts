import { expect, test, type Page } from '@playwright/test';
import type { ProdutosPrevistosDoProcessoDto } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';
import {
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
} from '@uniplus/shared-e2e';
import {
  criarProcessoComResultadoPrevisto,
  preliminar,
  unidadeDaFaseDeResultado,
} from '../fixtures/ciclo-novo-da-api';
import { prepararCatalogos } from '../fixtures/retificacao-da-api';
import { arquivoPdf, conferirArquivosVerificados } from '../support/envio-de-arquivos-na-tela';
import { marcarOpcao } from '../support/opcoes-do-design-system';

/**
 * Quem só tem a permissão de publicar os documentos na unidade da fase publica e abre o documento
 * do item dela, sem a permissão de publicar o processo.
 *
 * Roda com `E2E_BACKEND_REAL=1`, a stack da uniplus-api no ar e `E2E_ROTEIRO_DO_PROCESSO` com o
 * caminho de `scripts/roteiro-processo-teste-inscricao.sh` da API.
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const SO_NA_FASE = 'paulo.rodrigues';
const DOCUMENTO = 'resultado-preliminar-ficticio.pdf';
const AVISO =
  'O sistema pode não conseguir receber recursos contra este resultado. ' +
  'Na classificação, isso acontece quando o cálculo não está ligado à publicação e não é possível identificar quem pode recorrer. ' +
  'Antes de publicar, procure a equipe responsável pelo sistema; retificar o edital depois não altera o prazo aberto.';

const caminhoDe = (url: string) => new URL(url).pathname;

/** Os pedidos de arquivo que a tela fez à API, para conferir por qual rota foram. */
function anotarPedidosDeArquivo(pagina: Page): string[] {
  const caminhos: string[] = [];
  pagina.on('request', (pedido) => {
    const caminho = caminhoDe(pedido.url());
    // O endereço do armazenamento também traz o nome da pasta: só contam os pedidos à API.
    if (caminho.includes('/processos-seletivos/') && caminho.includes('/documentos-a-publicar'))
      caminhos.push(caminho);
  });
  return caminhos;
}

async function abrirEConferirDialogo(
  pagina: Page,
  processoId: string,
  item: Awaited<ReturnType<typeof preliminar>>,
): Promise<void> {
  const consulta = pagina.waitForResponse(
    (resposta) =>
      caminhoDe(resposta.url()) ===
        `/api/selecao/processos-seletivos/${processoId}/produtos-previstos` &&
      resposta.request().method() === 'GET',
  );
  await pagina.locator('button[form="pub-form"]').click();
  const resposta = await consulta;
  expect(resposta.status()).toBe(200);
  const dados = (await resposta.json()) as ProdutosPrevistosDoProcessoDto;
  const fase = dados.fases.find((valor) =>
    valor.produtos.some((produto) => produto.id === item.id),
  );
  expect(fase).toBeDefined();
  if (!fase) throw new Error('Fase do resultado não encontrada.');
  expect(fase.inicioDaFase).toBeTruthy();
  if (!fase.inicioDaFase) throw new Error('Fase sem início previsto.');
  expect(Date.parse(fase.inicioDaFase)).toBeGreaterThan(Date.now());
  const produto = fase.produtos.find((valor) => valor.id === item.id);
  expect(produto).toEqual(
    expect.objectContaining({
      id: item.id,
      ciclo: item.ciclo,
      ato: null,
      avisoAntesDePublicar: AVISO,
    }),
  );
  expect(produto?.cabeRecurso).toBe(true);
  expect(produto?.prazoPrevistoDoRecurso?.fim).toBeTruthy();
  const dialogo = pagina.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  await expect(dialogo.locator('#pub-aviso-antes-de-publicar')).toContainText(AVISO);
  const fim = produto?.prazoPrevistoDoRecurso?.fim;
  if (!fim) throw new Error('Prazo do recurso ausente.');
  const inicioExibido = formatarDataBr(fase.inicioDaFase, 'datetime');
  const fimExibido = formatarDataBr(fim, 'datetime');
  expect(inicioExibido).not.toBe('');
  expect(fimExibido).not.toBe('');
  await expect(
    dialogo.getByText(
      `A fase começa em ${inicioExibido}. A publicação será antes da data prevista.`,
    ),
  ).toBeVisible();
  await expect(
    dialogo.getByText(`Se publicado agora, o recurso seria aceito antes de ${fimExibido}.`),
  ).toBeVisible();
}

async function publicarOPreliminar(pagina: Page, processoId: string): Promise<void> {
  const item = await preliminar(processoId);
  expect(item.situacao.codigo).toBe('ABERTO');
  expect(item.podePublicar).toBe(true);
  expect(item.ato).toBeNull();
  expect(item.ciclo).toBe(1);
  expect(item.avisoAntesDePublicar).toBe(AVISO);
  const linha = pagina.getByRole('row').filter({ hasText: 'Resultado Preliminar' });
  await expect(linha).toHaveCount(1);
  await expect(linha.getByText(AVISO, { exact: true })).toBeVisible();
  const rota = `/api/selecao/processos-seletivos/${processoId}/produtos-previstos/${item.id}/publicacoes`;
  const pedidos: string[] = [];
  pagina.on('request', (pedido) => {
    const caminho = caminhoDe(pedido.url());
    if (
      pedido.method() === 'POST' &&
      caminho.startsWith(`/api/selecao/processos-seletivos/${processoId}/produtos-previstos/`) &&
      caminho.endsWith('/publicacoes')
    )
      pedidos.push(caminho);
  });
  await linha.getByRole('button', { name: /^Publicar Resultado/ }).click();
  await pagina.locator('#pub-assinante').fill('Pró-reitoria de Ensino');
  await pagina.locator('#pub-principal').setInputFiles(arquivoPdf(DOCUMENTO));
  await conferirArquivosVerificados(pagina, 'Documento principal', 1);
  await marcarOpcao(pagina, pagina.locator('#pub-politica'));
  await abrirEConferirDialogo(pagina, processoId, item);
  const dialogo = pagina.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  await dialogo.getByRole('button', { name: 'Publicar' }).click();
  await expect(
    dialogo.getByText('Confirme que quer publicar antes da data prevista.'),
  ).toBeVisible();
  expect(pedidos).toHaveLength(0);
  await pagina.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  expect(pedidos).toHaveLength(0);
  await abrirEConferirDialogo(pagina, processoId, item);
  const confirmacao = dialogo.getByRole('checkbox', {
    name: /Quero publicar antes da data prevista/,
  });
  await confirmacao.focus();
  await pagina.keyboard.press('Space');
  await expect(confirmacao).toBeChecked();
  expect(pedidos).toHaveLength(0);
  const publicacao = pagina.waitForResponse(
    (r) => caminhoDe(r.url()) === rota && r.request().method() === 'POST',
  );
  await dialogo.getByRole('button', { name: 'Publicar' }).click();
  expect((await publicacao).status()).toBe(201);
  expect(pedidos).toEqual([rota]);
  await expect(pagina.locator('#pub-form')).toBeHidden();
}

async function abrirODocumentoPublicado(pagina: Page): Promise<number> {
  const acesso = pagina.waitForResponse((r) => caminhoDe(r.url()).endsWith('/acesso'));
  await pagina
    .getByRole('button', { name: new RegExp(DOCUMENTO) })
    .first()
    .click();
  return (await acesso).status();
}

test.describe('Publicações pela unidade da fase, com a API', () => {
  let processoId = '';

  test.beforeAll(async () => {
    test.setTimeout(900_000);
    await prepararCatalogos();
    processoId = await criarProcessoComResultadoPrevisto();
    const perfil = await garantirPerfil(
      'E2E publicação pela fase',
      'Publica os documentos das fases da unidade.',
      ['selecao:documentos-da-fase:publicar'],
    );
    await garantirConcessao(SO_NA_FASE, perfil, await unidadeDaFaseDeResultado(processoId));
  });

  test('publica o resultado da fase e abre o documento pela rota da fase', async ({ browser }) => {
    test.setTimeout(900_000);
    const rota = `/processo-seletivo/${processoId}/publicacoes`;
    const pagina = await entrarComoPersona(browser, APP, SO_NA_FASE, rota);
    pagina.setDefaultTimeout(PRAZO_DA_RESPOSTA_DA_API_REAL_MS);
    const caminhos = anotarPedidosDeArquivo(pagina);
    // O item previsto na tela diz que a página carregou: só então a falta do botão vale.
    await expect(
      pagina
        .getByRole('row')
        .filter({ hasText: 'Resultado Preliminar' })
        .getByRole('button', { name: /^Publicar Resultado/ }),
    ).toBeVisible();
    await expect(pagina.getByRole('button', { name: 'Publicar documento' })).toHaveCount(0);

    await publicarOPreliminar(pagina, processoId);
    const situacao = await abrirODocumentoPublicado(pagina);

    expect(situacao).toBe(200);
    expect(caminhos.length).toBeGreaterThan(0);
    expect(caminhos.filter((caminho) => !caminho.includes('/fases/'))).toEqual([]);
  });
});
