import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import {
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  OPERADOR_DO_ROTEIRO,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { novoRascunhoComAFaseDeInscricao } from '../fixtures/cenario-da-projecao';
import {
  ApiDaRetificacao,
  criarProcesso,
  deslocarData,
  PERSONA,
  prepararCatalogos,
  type Ato,
} from '../fixtures/retificacao-da-api';
import {
  abrirPublicacaoDeDocumento,
  arquivoPdf,
  conferirArquivosVerificados,
  conferirDocumentoNaLista,
  confirmarPublicacao,
  derrubarOPrimeiroEnvio,
  garantirTipoDeAtoAvulso,
  listaDeArquivos,
  preencherIdentificacao,
} from '../support/envio-de-arquivos-na-tela';
import { irAoPasso } from '../support/navega-passo';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { abrirOAssistente } from '../support/passos-dos-documentos-na-ordem';
import {
  abrirRetificacao,
  conferirPublicacao,
  faseDeInscricao,
  fimDaFase,
  preencherAto,
  publicar,
} from '../support/retificacao-na-tela';

/**
 * O envio de arquivo, de ponta a ponta, nas telas que o usam: retificação, publicação de documento
 * e anexos do edital no rascunho. O armazenamento e a verificação do arquivo são os de verdade.
 *
 * Roda com `E2E_BACKEND_REAL=1`, a stack da uniplus-api no ar e `E2E_ROTEIRO_DO_PROCESSO` com o
 * caminho de `scripts/roteiro-processo-teste-inscricao.sh` da API.
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const ANEXO = 'anexo-ficticio.pdf';
const NOME_DO_ANEXO = 'Anexo fictício';
const NUMERO_DO_DOCUMENTO = '15';
const ANEXOS_DO_RASCUNHO = ['cronograma-ficticio.pdf', 'modelo-ficticio.pdf'] as const;

async function prorrogarInscricao(pagina: Page, api: ApiDaRetificacao): Promise<void> {
  const campo = fimDaFase(pagina, faseDeInscricao(await api.versao()));
  await expect(campo).not.toHaveValue('');
  await campo.fill(deslocarData(await campo.inputValue(), 1));
}

async function atosNovos(api: ApiDaRetificacao, anteriores: readonly Ato[]): Promise<Ato[]> {
  const conhecidos = new Set(anteriores.map((ato) => ato.id));
  return (await api.atos()).filter((ato) => !conhecidos.has(ato.id));
}

function nomesDosAnexos(atos: readonly Ato[]) {
  return atos.map((ato) => ato.anexos.map((anexo) => anexo.nomeDeExibicao));
}

async function enviarAnexoComQueda(pagina: Page): Promise<void> {
  await marcarOpcao(pagina, pagina.getByRole('radio', { name: 'Alterar os anexos' }));
  const pedidos = await derrubarOPrimeiroEnvio(pagina);
  await pagina.locator('#pub-anexos').setInputFiles(arquivoPdf(ANEXO));
  const tentarDeNovo = listaDeArquivos(pagina, 'Anexos').getByRole('button', {
    name: /^Tentar novamente/,
  });
  await expect(tentarDeNovo).toBeVisible({ timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS });
  await tentarDeNovo.click();
  await conferirArquivosVerificados(pagina, 'Anexos', 1);
  // A nova tentativa reaproveita o endereço já recebido e repete só a remessa.
  expect(pedidos).toEqual({ enderecosPedidos: 1, tentativasNoArmazenamento: 2 });
  await pagina.getByLabel(`Nome do anexo ${ANEXO}`).fill(NOME_DO_ANEXO);
}

async function abrirPublicacoes(browser: Browser, processoId: string): Promise<Page> {
  const rota = `/processo-seletivo/${processoId}/publicacoes`;
  const pagina = await entrarComoPersona(browser, APP, PERSONA, rota);
  pagina.setDefaultTimeout(PRAZO_DA_RESPOSTA_DA_API_REAL_MS);
  return pagina;
}

async function enviarPrincipalEAnexo(pagina: Page): Promise<void> {
  await pagina.locator('#pub-principal').setInputFiles(arquivoPdf('comunicado-ficticio.pdf'));
  await conferirArquivosVerificados(pagina, 'Documento principal', 1);
  await pagina.locator('#pub-anexos').setInputFiles(arquivoPdf(ANEXO));
  await conferirArquivosVerificados(pagina, 'Anexos', 1);
  await pagina.getByLabel(`Nome do anexo ${ANEXO}`).fill(NOME_DO_ANEXO);
}

async function abrirARevisao(pagina: Page, testInfo: TestInfo): Promise<void> {
  await irAoPasso(pagina, 'Revisão e publicação', testInfo);
  await expect(pagina.locator('#anexos-edital-arquivo')).toBeEnabled({
    timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  });
}

async function conferirAnexosNaTela(pagina: Page): Promise<void> {
  await conferirArquivosVerificados(pagina, 'Anexos do edital', ANEXOS_DO_RASCUNHO.length);
  for (const nome of ANEXOS_DO_RASCUNHO)
    await expect(pagina.getByLabel(`Nome do anexo ${nome}`, { exact: true })).toHaveValue(nome);
}

test.describe('Envio de arquivo nas telas da Seleção', () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    await prepararCatalogos();
    await garantirTipoDeAtoAvulso();
    const perfil = await garantirPerfil(
      'E2E envio de arquivos',
      'Acesso ao envio de arquivos fictícios.',
      ['selecao:processos:configurar', 'selecao:processos:publicar'],
    );
    await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
  });

  test('retifica com edital e anexo, repetindo o envio que caiu', async ({ browser }) => {
    test.setTimeout(900_000);
    const processoId = await criarProcesso();
    const api = new ApiDaRetificacao(processoId);
    const anteriores = await api.atos();
    const pagina = await abrirRetificacao(browser, processoId);
    await prorrogarInscricao(pagina, api);
    await preencherAto(pagina);
    await enviarAnexoComQueda(pagina);
    await publicar(pagina);
    await conferirPublicacao(pagina, 0);
    expect(nomesDosAnexos(await atosNovos(api, anteriores))).toEqual([[`${NOME_DO_ANEXO}.pdf`]]);
  });

  test('publica um documento com o PDF principal e um anexo', async ({ browser }) => {
    test.setTimeout(900_000);
    const processoId = await criarProcesso();
    const api = new ApiDaRetificacao(processoId);
    const anteriores = await api.atos();
    const pagina = await abrirPublicacoes(browser, processoId);
    await abrirPublicacaoDeDocumento(pagina);
    await preencherIdentificacao(pagina, NUMERO_DO_DOCUMENTO);
    await enviarPrincipalEAnexo(pagina);
    await confirmarPublicacao(pagina);
    await conferirDocumentoNaLista(pagina, NUMERO_DO_DOCUMENTO);
    expect(nomesDosAnexos(await atosNovos(api, anteriores))).toEqual([[`${NOME_DO_ANEXO}.pdf`]]);
  });

  test('guarda os anexos do edital no rascunho e os mostra na releitura', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(900_000);
    const nome = `E2E envio de anexos ${Date.now()}`;
    const { processoId } = await novoRascunhoComAFaseDeInscricao(nome);
    const pagina = await entrarComoPersona(browser, APP, OPERADOR_DO_ROTEIRO, '/processo-seletivo');
    pagina.setDefaultTimeout(PRAZO_DA_RESPOSTA_DA_API_REAL_MS);
    await abrirOAssistente(pagina, processoId);
    await abrirARevisao(pagina, testInfo);
    await pagina
      .locator('#anexos-edital-arquivo')
      .setInputFiles(ANEXOS_DO_RASCUNHO.map(arquivoPdf));
    await conferirAnexosNaTela(pagina);
    await pagina.reload();
    await abrirARevisao(pagina, testInfo);
    await conferirAnexosNaTela(pagina);
    await expect(pagina.getByText('Nome ainda não guardado.')).toBeHidden();
  });
});
