import { ORIGEM_NO_EDITAL } from './valor-do-enum';
import { faseDoServidor } from './cronograma-do-servidor';
import { PROVA_PRESENCIAL_DECLARADA_SEM_PROVA } from './prova-presencial-declarada';

export const PROCESSO_ID = '01960000-0000-7000-0000-000000000901';
export const DOCUMENTO_ID = '01960000-0000-7000-0000-000000000902';
export const ATO_ID = '01960000-0000-7000-0000-000000000908';
const ANEXO_A = '01960000-0000-7000-0000-00000000090a';
const ANEXO_B = '01960000-0000-7000-0000-00000000090b';

export const TIPO_ATO_DTO = {
  id: '01960000-0000-7000-0000-000000000903',
  codigo: 'PORTARIA',
  nome: 'Portaria',
  congelaConfiguracao: true,
  unicoPorObjeto: false,
  efeitoIrreversivel: true,
  ehResultado: false,
  vigenciaInicio: '2020-01-01',
  vigenciaFim: null,
  baseLegal: null,
  criadoEm: '2020-01-01T00:00:00Z',
};

/** Fase com `coletaInscricao: true` — o período de inscrição some da tela e vem da janela dela. */
export const FASE_DE_COLETA = faseDoServidor({
  tipoFase: { origemData: ORIGEM_NO_EDITAL },
});

export const ATO_DTO = {
  id: ATO_ID,
  orgao: 'CEPS/Unifesspa',
  serie: 'Edital de abertura',
  ano: 2027,
  numero: '001/2027',
  tipoCodigo: TIPO_ATO_DTO.codigo,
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
};

/** O que o processo publicado declara publicar: sem fase nem etapa com item previsto. */
export const PREVISTOS_DO_PROCESSO = {
  numeroDaVersao: 1,
  politicaDeDivulgacao: { camposPublicos: [], justificativa: null },
  fases: [],
  etapasSemFase: [],
};

export const DOCUMENTO_CONFIRMADO_DO_EDITAL = {
  id: DOCUMENTO_ID,
  processoSeletivoId: PROCESSO_ID,
  finalidade: { codigo: 'DOCUMENTO_DO_EDITAL', rotulo: 'Documento do edital' },
  nomeArquivo: 'edital.pdf',
  tipoDeMidia: 'application/pdf',
  status: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
  criadoEm: '2027-01-01T00:00:00Z',
  expiraEm: '2027-01-01T01:00:00Z',
  tamanhoBytes: 123456,
  hashSha256: 'a'.repeat(64),
  confirmadoEm: '2027-01-01T00:10:00Z',
};

export const SNAPSHOT_DA_PUBLICACAO = {
  snapshotPublicacaoId: '01960000-0000-7000-0000-000000000909',
  atoId: ATO_ID,
  schemaVersion: '1',
  algoritmoHash: 'c'.repeat(64),
  hashConfiguracao: 'd'.repeat(64),
  hashEdital: 'a'.repeat(64),
  configuracao: {},
};

const ATO_PUBLICADO_DO_PROCESSO = {
  id: ATO_ID,
  tipoCodigo: TIPO_ATO_DTO.codigo,
  tipoNome: 'Portaria',
  numero: '001/2027',
  dataDoAto: '2027-01-15',
  publicadoEm: '2027-01-15T12:00:00Z',
  assinante: 'Reitor da Unifesspa',
  atoCorrigidoId: null,
  motivoDaCorrecao: null,
  politicaDeDivulgacaoConfirmada: false,
};

function documentoDoAto(id: string, nomeArquivo: string, nomeDeExibicao: string | null) {
  return {
    documentoAPublicarId: id,
    nomeArquivo,
    nomeDeExibicao,
    tipoDeMidia: 'application/pdf',
    hashSha256: 'e'.repeat(64),
  };
}

export function atoDoProcesso() {
  return {
    ...ATO_PUBLICADO_DO_PROCESSO,
    documentoPrincipal: documentoDoAto(DOCUMENTO_ID, 'edital.pdf', null),
    anexos: [
      documentoDoAto(ANEXO_A, 'cronograma.pdf', 'Cronograma detalhado.pdf'),
      documentoDoAto(ANEXO_B, 'modelo-de-recurso.pdf', null),
    ],
  };
}

const IDENTIFICACAO_DO_PROCESSO = {
  id: PROCESSO_ID,
  nome: 'Processo Seletivo de teste',
  tipoProcesso: {
    origemId: '01960000-0000-7000-0000-000000000905',
    codigo: 'REGULAR_UNIFICADO',
    nome: 'Processo Seletivo Regular Unificado',
  },
  origemCandidatos: { codigo: 'INSCRICAO_PROPRIA', rotulo: 'Inscrição própria' },
  unidadeAdministradora: {
    origemId: '01960000-0000-7000-0000-000000000906',
    sigla: 'CEPS',
    slug: 'ceps',
    nome: 'CEPS',
    tipo: 'PROREITORIA',
    cidadeCodigoIbge: '1500107',
    cidadeNome: 'Marabá',
    cidadeUf: 'PA',
  },
  localidade: { codigoIbge: '1500107', nome: 'Marabá', uf: 'PA' },
};

const DIMENSOES_SEM_CADASTRO = {
  etapas: [],
  provaPresencial: PROVA_PRESENCIAL_DECLARADA_SEM_PROVA,
  atendimentoEspecializado: null,
  distribuicaoVagas: [],
  fada: null,
  aplicaFada: false,
  cascata: null,
  criteriosDesempate: [],
  documentosExigidos: [],
  regrasDeComprovacao: [],
  referenciaTemporalDados: null,
  regrasDerivacao: [],
  formularios: [],
  opcoesDosDados: [],
  configuracaoDivulgacao: null,
  configuracaoTaxaInscricao: null,
  algoritmoContagemPrazo: null,
  criadoEm: '2027-01-01T00:00:00Z',
};

export function processoDto(
  cronogramaFases: readonly unknown[],
  status: string,
  classificacao: unknown = null,
) {
  return {
    ...IDENTIFICACAO_DO_PROCESSO,
    situacao: situacaoDoProcesso(status),
    ...DIMENSOES_SEM_CADASTRO,
    classificacao,
    cronogramaFases,
  };
}

function situacaoDoProcesso(status: string) {
  return { codigo: status.toUpperCase(), rotulo: status === 'rascunho' ? 'Rascunho' : 'Publicado' };
}

const ATO_CORRETOR_ID = '01960000-0000-7000-0000-00000000090c';
export const DOCUMENTO_CORRETOR_ID = '01960000-0000-7000-0000-00000000090d';

export const ATOS_COM_CORRECAO = [
  {
    ...atoDoProcesso(),
    corrigidaPor: {
      atoId: ATO_CORRETOR_ID,
      tipoNome: 'Errata',
      numero: '002/2027',
      natureza: { codigo: 'ERRATA', rotulo: 'Errata' },
    },
  },
  {
    ...atoDoProcesso(),
    id: ATO_CORRETOR_ID,
    tipoCodigo: 'ERRATA',
    tipoNome: 'Errata',
    numero: '002/2027',
    atoCorrigidoId: ATO_ID,
    anexos: [],
    documentoPrincipal: documentoDoAto(DOCUMENTO_CORRETOR_ID, 'errata.pdf', null),
  },
];
