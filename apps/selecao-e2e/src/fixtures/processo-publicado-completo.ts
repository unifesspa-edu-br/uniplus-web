import { OPERADOR_ALGUM_DE, PAPEL_PRELIMINAR } from './valor-do-enum';
import type {
  ConfiguracaoDoFadaDto,
  CriterioDesempateDto,
  EtapaProcessoDto,
  PapelDaBancaCodigo,
  TipoDeBancaCodigo,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import { PROCESSO_PUBLICADO_DA_MEDICINA } from './consulta-da-medicina';
import { ID_DO_TIPO_ENTREVISTA } from './tipos-de-banca';
import {
  etapaDoServidor,
  faseDoServidor,
  PARAMETROS_DO_RECURSO_DO_SERVIDOR,
} from './cronograma-do-servidor';
import {
  PARAMETROS_DO_DESEMPATE_SEM_VALOR as PARAMETROS_SEM_VALOR,
  referencia,
} from './regras-congeladas-do-servidor';
import { regraDaExigencia } from './regra-de-comprovacao-do-servidor';

type RecursoDaEtapa = EtapaProcessoDto['publicacoes']['recursos'][number];

const TIPO_DA_BANCA = {
  codigo: {
    codigo: 'BANCA_ANALISE_DOCUMENTAL' as TipoDeBancaCodigo,
    rotulo: 'Banca de análise documental',
  },
  posicaoNoTipo: 1,
  papel: {
    codigo: 'AVALIA_O_MERITO' as PapelDaBancaCodigo,
    rotulo: 'Avalia o mérito',
  },
  exigeDuasOuMaisBancas: false,
  encerraRecursoNaPrimeiraInstancia: false,
  tiposDeDecisaoJulgados: [],
};

/**
 * O processo da Medicina 2027 publicado, com os 12 passos preenchidos: é o que a varredura da
 * consulta (web#905) percorre. Soma ao que a fixture de consulta já traz — tipo, identificação,
 * taxa, atendimento, formulário, quadro de vagas e cascata — o Fator de Atenuação, o desempate, a
 * classificação com a regra de eliminação, uma fase de coleta com recurso e banca, uma etapa
 * pontuada e dois documentos exigidos.
 *
 * Só dado de catálogo e de configuração do certame: nenhum dado de candidato.
 */
export const ID_DO_PROCESSO_COMPLETO = PROCESSO_PUBLICADO_DA_MEDICINA.id;

const FASE_ID = '01a0d640-0000-7000-8000-0000000000a1';
const FASE_RECURSO_ID = '01a0d640-0000-7000-8000-0000000000a6';
const TIPO_FASE_RECURSO_ID = '01a0d640-0000-7000-8000-0000000000a7';
const TIPO_FASE_ID = '01a0d640-0000-7000-8000-0000000000a2';
const CODIGO_DA_FASE = 'COLETA_INSCRICAO';
const TIPO_ETAPA_ID = '01a0d640-0000-7000-8000-0000000000b1';
const CATEGORIA_ID = '01a0d640-0000-7000-8000-0000000000c2';
const PRODUTO_ID = '01a0d640-0000-7000-8000-0000000000d1';
const BASE_LEGAL_DO_FADA_ID = 'ba5e0000-0000-7000-8000-000000000001';

/** A unidade que responde pela fase, como a cópia gravada no processo a devolve. */
export const UNIDADE_RESPONSAVEL_DA_FASE = {
  origemId: '01a0d640-0000-7000-8000-0000000000a3',
  sigla: 'CEPS',
  slug: 'ceps',
  nome: 'Centro de Processos Seletivos',
} as const;

const PARAMETROS_DO_RECURSO: RecursoDaEtapa['parametros'] = {
  ...PARAMETROS_DO_RECURSO_DO_SERVIDOR,
  formularioCodigo: 'RECURSO_HOMOLOGACAO',
  admiteInstanciaSuperior: true,
  prazoSegundaInstanciaValor: 3,
  prazoSegundaInstanciaUnidade: { codigo: 'DIAS_UTEIS', rotulo: 'Dias úteis' },
} as RecursoDaEtapa['parametros'];

export const PROCESSO_PUBLICADO_COMPLETO = {
  ...PROCESSO_PUBLICADO_DA_MEDICINA,
  aplicaFada: true,
  opcoesDeCurso: { numero: 1, indicaCursoDaListaDeEspera: false },
  fada: {
    id: '01a0d640-0000-7000-8000-0000000000e1',
    regra: referencia('BONUS-MULTIPLICATIVO'),
    fator: 1.2,
    teto: null,
    dadoElegibilidadeCodigo: null,
    baseLegal: {
      id: BASE_LEGAL_DO_FADA_ID,
      tipoInstrumento: 'PORTARIA',
      identificacao: 'Portaria Unifesspa nº 2514/2023',
      descricao: 'Institui inclusão regional.',
      municipios: [{ codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' }],
    },
  } satisfies JsonDaApi<ConfiguracaoDoFadaDto>,
  formularios: [
    ...PROCESSO_PUBLICADO_DA_MEDICINA.formularios.map((formulario) => ({
      ...formulario,
      faseId: FASE_ID,
    })),
    {
      codigo: 'RECURSO_HOMOLOGACAO',
      faseId: FASE_RECURSO_ID,
      obrigatorio: false,
      consequenciaDaFaltaDeEnvio: null,
      titulo: 'Recurso da homologação',
      modeloOrigem: null,
      paginas: [],
      coleta: { itens: [], grupos: [] },
      termos: [],
    },
  ],
  criteriosDesempate: [
    {
      id: '01a0d640-0000-7000-8000-0000000000e2',
      ordem: 1,
      regra: referencia('DESEMPATE_MAIOR_IDADE'),
      parametros: PARAMETROS_SEM_VALOR,
    },
  ] satisfies readonly JsonDaApi<CriterioDesempateDto>[],
  classificacao: {
    id: '01a0d640-0000-7000-8000-0000000000e3',
    regraCalculo: referencia('FORMULA_MEDIA_PONDERADA'),
    regraArredondamento: referencia('PRECISAO_TRUNCAR'),
    casasArredondamento: 2,
    regraOrdemAlocacao: referencia('ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA'),
    regrasEliminacao: [
      {
        id: '01a0d640-0000-7000-8000-0000000000e4',
        regra: referencia('ELIMINACAO_ZERO_EM_AREA'),
        etapaRef: null,
        notaMinima: null,
        minimo: null,
        areaCodigo: null,
      },
    ],
    concorrenciaDuplaAplicavel: false,
    baseadoEmEnem: false,
    escalaNotaFinal: 100,
    resolucaoPesoAreaEnem: null,
    quadroPesoAreaEnem: [],
  },
  etapas: [
    etapaDoServidor({
      id: '01a0d640-0000-7000-8000-0000000000f1',
      identificacao: {
        tipoEtapa: {
          origemId: TIPO_ETAPA_ID,
          codigo: 'PROVA_OBJETIVA',
          nome: 'Prova objetiva',
          notaDeOrigemNoEnem: false,
          admiteConferencia: false,
          exigeCorrecaoIndependente: false,
        },
        faseCodigo: CODIGO_DA_FASE,
      },
      janela: { inicio: '2027-01-20T08:00:00Z', fim: '2027-01-20T12:00:00Z' },
      publicacoes: {
        produtos: [{ id: PRODUTO_ID, atoCodigo: 'RESULTADO_PRELIMINAR', papel: PAPEL_PRELIMINAR }],
        recursos: [
          {
            id: '01a0d640-0000-7000-8000-0000000000f3',
            regra: referencia('RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO'),
            parametros: PARAMETROS_DO_RECURSO,
            produtoAncoraId: PRODUTO_ID,
            atoAncoraCodigo: 'RESULTADO_PRELIMINAR',
            procedimentos: [],
          },
        ],
      },
      bancas: [
        {
          id: '01a0d640-0000-7000-8000-0000000000f2',
          chave: '01a0d640-0000-7000-8000-0000000000f2',
          tipoBancaOrigemId: ID_DO_TIPO_ENTREVISTA,
          ...TIPO_DA_BANCA,
          nome: 'Banca geral',
          regraDeDeliberacao: null,
        },
      ],
    }),
  ],
  cronogramaFases: [
    faseDoServidor({
      id: FASE_ID,
      codigo: CODIGO_DA_FASE,
      tipoFase: {
        origemId: TIPO_FASE_ID,
        agrupaEtapas: true,
        coletaInscricao: true,
      },
      cronograma: { unidadeResponsavel: UNIDADE_RESPONSAVEL_DA_FASE },
      publicacoes: {
        produtos: [{ id: PRODUTO_ID, atoCodigo: 'RESULTADO_PRELIMINAR', papel: PAPEL_PRELIMINAR }],
        produzResultado: true,
        regraRecurso: {
          id: '01a0d640-0000-7000-8000-0000000000c5',
          produtoAncoraId: PRODUTO_ID,
          regra: referencia('RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO'),
          parametros: PARAMETROS_DO_RECURSO,
          procedimentos: [],
        },
      },
      bancasRequeridas: [
        {
          id: '01a0d640-0000-7000-8000-0000000000c3',
          chave: '01a0d640-0000-7000-8000-0000000000c3',
          tipoBancaOrigemId: ID_DO_TIPO_ENTREVISTA,
          ...TIPO_DA_BANCA,
          nome: 'Banca geral',
          regraDeDeliberacao: null,
          candidatosAtendidos: [
            {
              id: '01a0d640-0000-7000-8000-0000000000c4',
              categoriaDocumentoOrigemId: CATEGORIA_ID,
              codigo: 'IDENTIFICACAO',
            },
          ],
        },
      ],
    }),
    {
      ...faseDoServidor({
        id: FASE_RECURSO_ID,
        codigo: 'RECURSO_HOMOLOGACAO',
        tipoFase: { origemId: TIPO_FASE_RECURSO_ID, coletaInscricao: false },
        cronograma: {
          ordem: 2,
          inicio: '2027-02-01T00:00:00Z',
          fim: '2027-02-10T23:59:59Z',
          unidadeResponsavel: UNIDADE_RESPONSAVEL_DA_FASE,
        },
      }),
      chave: 'fase-2',
    },
  ],
  regrasDeComprovacao: [
    regraDaExigencia({
      id: '01a0d640-0000-7000-8000-000000000a11',
      faseId: FASE_ID,
      tipoDocumento: {
        id: '01a0d640-0000-7000-8000-000000000a21',
        codigo: 'DOC_IDENTIDADE',
        nome: 'Documento de identidade',
      },
      obrigatorio: true,
      consequenciaDoDescumprimento: 'ELIMINA_DO_PROCESSO',
    }),
    regraDaExigencia({
      id: '01a0d640-0000-7000-8000-000000000a12',
      faseId: FASE_ID,
      tipoDocumento: {
        id: '01a0d640-0000-7000-8000-000000000a22',
        codigo: 'AUTODECLARACAO_PPI',
        nome: 'Autodeclaração étnico-racial',
      },
      obrigatorio: false,
      consequenciaDoDescumprimento: 'RETIRA_A_MODALIDADE',
      condicoes: [
        {
          id: '01a0d640-0000-7000-8000-000000000a13',
          clausula: 1,
          dado: 'MODALIDADE',
          operador: OPERADOR_ALGUM_DE,
          valor: '["LB_PPI"]',
        },
      ],
    }),
  ],
  algoritmoContagemPrazo: referencia('CONTAGEM-PRAZO-DIAS-UTEIS'),
} as const;

/** O ato da publicação e o snapshot vigente que a Revisão lê no processo publicado. */
export const ATO_PUBLICADO = {
  id: '01a0d640-0000-7000-8000-0000000000aa',
  orgao: 'CEPS/Unifesspa',
  serie: 'Edital de abertura',
  ano: 2027,
  numero: '001/2027',
  tipoCodigo: 'PORTARIA',
  congelaConfiguracao: true,
  efeitoIrreversivel: true,
  unicoPorObjeto: false,
  dataDoAto: '2027-01-15',
  documentoHash: 'b'.repeat(64),
  assinante: 'Reitor da Unifesspa',
  publicadoEm: '2027-01-15T12:00:00Z',
  versaoDoObjetoId: null,
  versaoDoObjetoHash: null,
  atoRetificadoId: null,
  motivoRetificacao: null,
  avisos: null,
  _links: null,
} as const;

export const SNAPSHOT_VIGENTE = {
  snapshotPublicacaoId: '01a0d640-0000-7000-8000-0000000000ab',
  atoId: ATO_PUBLICADO.id,
  schemaVersion: '1',
  algoritmoHash: 'c'.repeat(64),
  hashConfiguracao: 'd'.repeat(64),
  hashEdital: 'a'.repeat(64),
  configuracao: {},
} as const;

/** O ato da versão vigente, como a consulta dos atos do processo o devolve, com um anexo do edital. */
export const ATO_DO_PROCESSO = {
  id: ATO_PUBLICADO.id,
  tipoCodigo: 'PORTARIA',
  tipoNome: 'Portaria',
  numero: '001/2027',
  dataDoAto: '2027-01-15',
  publicadoEm: '2027-01-15T12:00:00Z',
  assinante: 'Reitor da Unifesspa',
  atoCorrigidoId: null,
  motivoDaCorrecao: null,
  politicaDeDivulgacaoConfirmada: false,
  documentoPrincipal: {
    documentoAPublicarId: '01a0d640-0000-7000-8000-0000000000ac',
    nomeArquivo: 'edital.pdf',
    nomeDeExibicao: null,
    tipoDeMidia: 'application/pdf',
    hashSha256: 'a'.repeat(64),
  },
  anexos: [
    {
      documentoAPublicarId: '01a0d640-0000-7000-8000-0000000000ad',
      nomeArquivo: 'cronograma.pdf',
      nomeDeExibicao: 'Cronograma detalhado.pdf',
      tipoDeMidia: 'application/pdf',
      hashSha256: 'c'.repeat(64),
    },
  ],
} as const;

export const DOCUMENTO_DO_EDITAL = {
  id: '01a0d640-0000-7000-8000-0000000000ac',
  processoSeletivoId: ID_DO_PROCESSO_COMPLETO,
  finalidade: { codigo: 'DOCUMENTO_DO_EDITAL', rotulo: 'Documento do edital' },
  nomeArquivo: 'edital.pdf',
  tipoDeMidia: 'application/pdf',
  status: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
  criadoEm: '2027-01-01T00:00:00Z',
  expiraEm: '2027-01-01T01:00:00Z',
  tamanhoBytes: 123456,
  hashSha256: 'a'.repeat(64),
  confirmadoEm: '2027-01-01T00:10:00Z',
} as const;

/** A fase do catálogo institucional que o cronograma do processo referencia. */
export const TIPOS_DE_FASE = [
  {
    id: TIPO_FASE_ID,
    codigo: CODIGO_DA_FASE,
    nome: 'Inscrição',
    descricao: null,
    unidadeSugerida: null,
    agrupaEtapas: true,
    permitePedidoDeReenvio: false,
    admiteAgruparEtapas: true,
    baseLegal: null,
    coletaInscricao: true,
    origemData: 'NO_EDITAL',
    criadoEm: '2026-08-30T12:00:00Z',
  },
  {
    id: TIPO_FASE_RECURSO_ID,
    codigo: 'RECURSO_HOMOLOGACAO',
    nome: 'Recurso da homologação',
    descricao: null,
    unidadeSugerida: null,
    agrupaEtapas: false,
    permitePedidoDeReenvio: false,
    admiteAgruparEtapas: false,
    baseLegal: null,
    coletaInscricao: false,
    origemData: 'NO_EDITAL',
    criadoEm: '2026-08-30T12:00:00Z',
  },
] as const;
