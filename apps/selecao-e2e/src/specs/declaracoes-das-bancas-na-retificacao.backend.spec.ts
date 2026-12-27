import { expect, test } from '@playwright/test';
import { garantirConcessao, garantirPerfil, unidadeDoCertame } from '@uniplus/shared-e2e';
import {
  ApiDaRetificacao,
  criarProcesso,
  deslocarData,
  garantirTipoDeAto,
  PERSONA,
  prepararCatalogos,
  type Configuracao,
} from '../fixtures/retificacao-da-api';
import {
  arquivoDaVersao,
  escolherArquivo,
  esperarConferencia,
} from '../support/arquivo-da-retificacao';
import {
  abrirRetificacao,
  conferirPublicacao,
  conferirTelaDePublicacoes,
  faseDeInscricao,
  fimDaFase,
  preencherAto,
  publicar,
} from '../support/retificacao-na-tela';

const DECLARACOES = {
  criterioDeAtribuicaoDoRecurso: 'SEM_PREFERENCIA',
  presidenciaPodeRedesignarAnalise: true,
  presidenciaPodeRedesignarRecurso: false,
  bancaQueJulgaORecurso: 'PROPRIA_BANCA',
};

interface BancaDoArquivo {
  tipoBancaCodigo: string;
  [campo: string]: unknown;
}

function bancaDaHomologacao(documento: Configuracao): BancaDoArquivo {
  const fase = documento.cronograma.fases.find((item) => item.tipoFaseCodigo === 'RESULTADO_FINAL');
  if (!fase) throw new Error('Fase de resultado não encontrada.');
  const bancas = (fase as unknown as { bancasRequeridas: BancaDoArquivo[] }).bancasRequeridas;
  const banca = bancas.find((item) => item.tipoBancaCodigo === 'BANCA_HOMOLOGACAO_INSCRICOES');
  if (!banca) throw new Error('Banca de homologação não encontrada na fase de resultado.');
  return banca;
}

function prepararArquivo(publicado: Configuracao, indice: number): Configuracao {
  const arquivo = arquivoDaVersao(publicado);
  arquivo.cronograma.fases[indice].fim = deslocarData(arquivo.cronograma.fases[indice].fim, 1);
  const fase = arquivo.cronograma.fases.find((item) => item.tipoFaseCodigo === 'RESULTADO_FINAL');
  if (!fase) throw new Error('Fase de resultado não encontrada.');
  const resultado = fase as unknown as { bancasRequeridas: BancaDoArquivo[] };
  const banca = bancaDaHomologacao(arquivo);
  expect(
    resultado.bancasRequeridas.some((item) => item.tipoBancaCodigo === 'BANCA_ANALISE_RECURSOS'),
  ).toBe(true);
  resultado.bancasRequeridas = resultado.bancasRequeridas
    .filter((item) => item.tipoBancaCodigo !== 'BANCA_ANALISE_RECURSOS')
    .map((item) => (item === banca ? { ...item, ...DECLARACOES } : item));
  arquivo['identificacao'] = {
    ...(arquivo['identificacao'] as object),
    tipoDeAtoDeReferenciaDaAnalise: 'CONVOCACAO',
  };
  return arquivo;
}

function conferirDeclaracoes(documento: Configuracao): void {
  expect(bancaDaHomologacao(documento)).toMatchObject(DECLARACOES);
  expect(documento['identificacao']).toMatchObject({
    tipoDeAtoDeReferenciaDaAnalise: 'CONVOCACAO',
  });
}

test.beforeAll(async () => {
  test.setTimeout(180_000);
  await prepararCatalogos();
  await garantirTipoDeAto({
    codigo: 'CONVOCACAO',
    nome: 'Convocação fictícia',
    congelaConfiguracao: false,
    unicoPorObjeto: false,
    efeitoIrreversivel: false,
    ehResultado: false,
    publicavelComoAvulso: false,
    exigeAtoCorrigido: false,
    vigenciaInicio: '2026-01-01',
    vigenciaFim: null,
    baseLegal: null,
  });
  const perfil = await garantirPerfil(
    'E2E retificação — configuração e publicação',
    'Acesso à retificação fictícia.',
    ['selecao:processos:configurar', 'selecao:processos:publicar'],
  );
  await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
});

test('preserva as declarações ao retificar pela tela após carregar o arquivo', async ({
  browser,
}) => {
  test.setTimeout(900_000);
  const processoId = await criarProcesso();
  const api = new ApiDaRetificacao(processoId);
  const versao = await api.versao();
  const indice = faseDeInscricao(versao);
  const arquivo = prepararArquivo(versao.documento, indice);
  const pagina = await abrirRetificacao(browser, processoId);
  await preencherAto(pagina);
  await escolherArquivo(pagina, arquivo);
  await esperarConferencia(pagina, 'A configuração do arquivo foi conferida e não tem recusas.');
  await publicar(pagina);
  await conferirPublicacao(pagina, 0);
  const primeira = await api.versao();
  expect(primeira.documento.versao).toBe(2);
  expect(Date.parse(primeira.documento.cronograma.fases[indice].fim)).toBe(
    Date.parse(arquivo.cronograma.fases[indice].fim),
  );
  conferirDeclaracoes(primeira.documento);
  await pagina.context().close();

  const segundaPagina = await abrirRetificacao(browser, processoId);
  const campo = fimDaFase(segundaPagina, indice);
  const fim = deslocarData(await campo.inputValue(), 1);
  await campo.fill(fim);
  await preencherAto(segundaPagina);
  await publicar(segundaPagina);
  await conferirTelaDePublicacoes(segundaPagina);
  const segunda = await api.versao();
  expect(segunda.documento.versao).toBe(3);
  expect(Date.parse(segunda.documento.cronograma.fases[indice].fim)).toBe(
    Date.parse(`${fim}-03:00`),
  );
  conferirDeclaracoes(segunda.documento);
  await segundaPagina.context().close();
});
