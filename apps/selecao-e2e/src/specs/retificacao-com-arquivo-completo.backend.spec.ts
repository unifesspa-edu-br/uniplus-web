import { expect, test, type Page } from '@playwright/test';
import {
  assertReflowContract,
  criarProcessoComDocumentosNaInscricao,
  garantirConcessao,
  garantirPerfil,
  runAxeWcagAA,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import {
  ApiDaRetificacao,
  deslocarData,
  PERSONA,
  prepararCatalogos,
  type Configuracao,
} from '../fixtures/retificacao-da-api';
import {
  FORMULARIO_DE_INSCRICAO,
  nomeDoTipoDeDocumento,
} from '../support/api-dos-documentos-exigidos';
import { elementosForaDaArea, sobraHorizontalDe } from '../support/anexo-de-nome-longo';
import {
  abrirGruposDoResumo,
  areaDoArquivo,
  arquivoDaVersao,
  comExigencias,
  comRegrasSobre,
  conferirArquivoEmUso,
  conteudoDaExigencia,
  escolherArquivo,
  esperarConferencia,
  exigenciasDe,
  grupoDoResumo,
  type ExigenciaDoArquivo,
} from '../support/arquivo-da-retificacao';
import {
  abrirRetificacao,
  analisar,
  conferirAtoPreservado,
  conferirPublicacao,
  confirmacao,
  faseDeInscricao,
  preencherAto,
} from '../support/retificacao-na-tela';

const TIPO_RETIRADO = 'HISTORICO_ENSINO_MEDIO';
const TIPO_INCLUIDO = 'RG';
const CHAVE_INCLUIDA = 'documento_ficticio_incluido';
const SEM_RECUSAS = 'A configuração do arquivo foi conferida e não tem recusas.';
let nomeRetirado = '';
let nomeIncluido = '';

interface Cenario {
  readonly processoId: string;
  readonly api: ApiDaRetificacao;
  readonly publicado: Configuracao;
  readonly indice: number;
  readonly retirada: ExigenciaDoArquivo;
}

async function novoCenario(comAnexo = false): Promise<Cenario> {
  const processoId = await criarProcessoComDocumentosNaInscricao({
    nome: 'E2E retificação com arquivo',
    identificador: 'e2e-retificacao-com-arquivo',
    documentos: [
      {
        codigoDoTipo: TIPO_RETIRADO,
        faseCodigo: 'INSCRICAO',
        formularioCodigo: FORMULARIO_DE_INSCRICAO,
      },
    ],
  });
  const api = new ApiDaRetificacao(processoId);
  if (comAnexo) await publicarAnexo(api);
  const versao = await api.versao();
  const indice = faseDeInscricao(versao);
  const { chave } = versao.documento.cronograma.fases[indice] as unknown as { chave: string };
  const retirada = exigenciasDe(versao.documento).find(
    (item) => item.tipoDocumentoCodigo === TIPO_RETIRADO && item.faseChave === chave,
  );
  if (!retirada) throw new Error('O documento exigido na inscrição não foi publicado.');
  return { processoId, api, publicado: versao.documento, indice, retirada };
}

async function publicarAnexo(api: ApiDaRetificacao): Promise<void> {
  const versao = await api.versao();
  const fase = versao.documento.cronograma.fases[faseDeInscricao(versao)];
  fase.fim = deslocarData(fase.fim, 1);
  const edital = await api.enviarDocumento();
  const documentoId = await api.enviarDocumento('ANEXO_DO_EDITAL');
  await api.retificar(versao, edital, [{ documentoId, nome: 'Anexo fictício' }]);
}

/** Prorroga a inscrição e troca um documento exigido por outro, também na regra que o cita. */
function arquivoAlterado({ publicado, indice, retirada }: Cenario): Configuracao {
  const arquivo = arquivoDaVersao(publicado);
  const fase = arquivo.cronograma.fases[indice];
  fase.fim = deslocarData(fase.fim, 1);
  const exigencias = exigenciasDe(arquivo);
  const modelo = exigencias.find(({ chave }) => chave === retirada.chave);
  if (!modelo) throw new Error('O documento exigido não está no arquivo.');
  return comExigencias(comRegrasSobre(arquivo, modelo.chave, CHAVE_INCLUIDA), [
    ...exigencias.filter((item) => item !== modelo),
    { ...modelo, chave: CHAVE_INCLUIDA, tipoDocumentoCodigo: TIPO_INCLUIDO },
  ]);
}

async function conferirResumo(pagina: Page): Promise<void> {
  const resumo = areaDoArquivo(pagina).locator('sel-resumo-do-arquivo');
  await expect(resumo.getByText('Incluídos: 1', { exact: true })).toBeVisible();
  await abrirGruposDoResumo(resumo);
  for (const grupo of ['Documentos exigidos', 'Regras de comprovação'])
    for (const nome of [nomeRetirado, nomeIncluido])
      await expect(
        grupoDoResumo(resumo, grupo)
          .getByRole('listitem')
          .filter({ hasText: `${nome} — fase Inscrição` }),
      ).toHaveCount(1);
  await expect(resumo.getByText('Retirados: 1', { exact: true })).toBeVisible();
  await expect(resumo).not.toContainText(CHAVE_INCLUIDA);
  await expect(pagina.locator('sel-resumo-das-datas-alteradas').first()).toContainText(
    'Fase: Inscrição — fim',
  );
}

async function conferirAcessibilidade(pagina: Page): Promise<void> {
  const resultado = await runAxeWcagAA(pagina, {
    include: 'sel-carregar-configuracao-preparada',
  });
  expect(resultado.violations).toEqual([]);
  expect(resultado.passes.some((regra) => regra.id === 'color-contrast')).toBe(true);
  const tamanhoInicial = pagina.viewportSize();
  await pagina.setViewportSize({ width: 320, height: 720 });
  const area = areaDoArquivo(pagina);
  const sobra = await sobraHorizontalDe(area);
  const elementos = sobra > 1 ? await elementosForaDaArea(area) : [];
  expect(sobra, `Elementos fora da área: ${elementos.join(', ')}`).toBeLessThanOrEqual(1);
  await assertReflowContract(pagina);
  if (tamanhoInicial) await pagina.setViewportSize(tamanhoInicial);
}

/** Confirma e devolve a configuração que a tela mandou para publicar. */
async function confirmarEnvio(pagina: Page): Promise<unknown> {
  const pedido = pagina.waitForRequest(
    (item) => item.method() === 'POST' && new URL(item.url()).pathname.endsWith('/retificacoes'),
  );
  await confirmacao(pagina)
    .getByRole('button', { name: 'Enviar retificação', exact: true })
    .click();
  const corpo = (await pedido).postDataJSON() as Record<string, unknown>;
  expect(corpo).not.toHaveProperty('anexos');
  return corpo['configuracao'];
}

function exigenciaIncluida(documento: Configuracao): ExigenciaDoArquivo {
  const incluida = exigenciasDe(documento).find(({ chave }) => chave === CHAVE_INCLUIDA);
  if (!incluida) throw new Error('O documento incluído pelo arquivo não está na configuração.');
  return incluida;
}

async function conferirVersaoNova(cenario: Cenario, arquivo: Configuracao): Promise<void> {
  const { api, publicado, indice, retirada } = cenario;
  const atual = (await api.versao()).documento;
  const fim = atual.cronograma.fases[indice].fim;
  expect(Date.parse(fim)).toBe(Date.parse(arquivo.cronograma.fases[indice].fim));
  const incluida = exigenciaIncluida(atual);
  expect(conteudoDaExigencia(incluida)).toEqual(conteudoDaExigencia(exigenciaIncluida(arquivo)));
  const esperado = comRegrasSobre(structuredClone(publicado), retirada.chave, CHAVE_INCLUIDA);
  esperado.cronograma.fases[indice].fim = fim;
  esperado.versao = publicado.versao + 1;
  esperado.publicadoEm = atual.publicadoEm;
  const mantidas = exigenciasDe(publicado).filter(({ chave }) => chave !== retirada.chave);
  const semAIncluida = exigenciasDe(atual).filter((item) => item !== incluida);
  expect(comExigencias(atual, semAIncluida)).toEqual(comExigencias(esperado, mantidas));
}

test.describe('Retificação com o arquivo da configuração completa', () => {
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await prepararCatalogos();
    const perfil = await garantirPerfil(
      'E2E retificação com arquivo',
      'Acesso à retificação fictícia.',
      ['selecao:processos:configurar', 'selecao:processos:publicar'],
    );
    await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
    nomeRetirado = await nomeDoTipoDeDocumento(TIPO_RETIRADO);
    nomeIncluido = await nomeDoTipoDeDocumento(TIPO_INCLUIDO);
  });

  test('publica a configuração do arquivo e mantém o ato e os anexos', async ({ browser }) => {
    test.setTimeout(900_000);
    const cenario = await novoCenario(true);
    const atoAnterior = await cenario.api.atoVigente();
    expect(atoAnterior.anexos).toHaveLength(1);
    const arquivo = arquivoAlterado(cenario);
    const pagina = await abrirRetificacao(browser, cenario.processoId);
    await preencherAto(pagina);

    await escolherArquivo(pagina, arquivo);
    await conferirArquivoEmUso(pagina);
    await esperarConferencia(pagina, SEM_RECUSAS);
    await conferirAtoPreservado(pagina);
    await conferirResumo(pagina);
    await conferirAcessibilidade(pagina);

    await analisar(pagina);
    await expect(confirmacao(pagina).locator('sel-resumo-do-arquivo')).toContainText(
      `${nomeIncluido} — fase Inscrição`,
    );
    expect(await confirmarEnvio(pagina)).toEqual(arquivo);
    await conferirPublicacao(pagina, 1);
    await conferirVersaoNova(cenario, arquivo);
    const atoNovo = await cenario.api.atoVigente();
    expect(atoNovo.id).not.toBe(atoAnterior.id);
    expect(atoNovo.anexos).toEqual(atoAnterior.anexos);
  });

  test('mostra as recusas do arquivo pelo nome e aceita o arquivo corrigido', async ({
    browser,
  }) => {
    test.setTimeout(660_000);
    const cenario = await novoCenario();
    const arquivo = arquivoAlterado(cenario);
    const pagina = await abrirRetificacao(browser, cenario.processoId);
    const emUso = pagina.getByRole('heading', { name: 'A configuração do arquivo está em uso' });

    const identificacao = arquivo['identificacao'] as object;
    await escolherArquivo(pagina, {
      ...arquivo,
      identificacao: { ...identificacao, identificadorLegivel: 'outro-processo-ficticio' },
    });
    await expect(areaDoArquivo(pagina)).toContainText('O arquivo é de outro processo.');
    await expect(emUso).toBeHidden();

    const comFaseInexistente = exigenciasDe(arquivo).map((item) =>
      item.chave === CHAVE_INCLUIDA ? { ...item, faseChave: 'fase_que_nao_existe' } : item,
    );
    await escolherArquivo(pagina, comExigencias(arquivo, comFaseInexistente));
    await conferirArquivoEmUso(pagina);
    await esperarConferencia(pagina, /Pontos a resolver encontrados na conferência: \d+\./u);
    await expect(pagina.locator('sel-conferencia-do-arquivo')).toContainText(
      `${nomeIncluido} — a fase indicada não existe no arquivo`,
    );

    await escolherArquivo(pagina, arquivo);
    await esperarConferencia(pagina, SEM_RECUSAS);
    await expect(pagina.locator('sel-conferencia-do-arquivo')).not.toContainText(
      'a fase indicada não existe no arquivo',
    );
    expect((await cenario.api.versao()).documento.versao).toBe(1);
  });
});
