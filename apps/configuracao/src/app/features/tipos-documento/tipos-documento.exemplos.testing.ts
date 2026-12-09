import {
  ClassificacaoDeProtecaoCodigo,
  FormatoDoTipoDeDocumentoCodigo as Formato,
  HipoteseLegalTratamentoCodigo,
  SituacaoDaAprovacaoCodigo,
  type CategoriaDocumentoDto,
  type ItemDaProtecaoDoCatalogoDto,
  type TipoDocumentoDto,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';

/** A proteção de dados que o formulário exige, preenchida como Isabella faria. */
export const PROTECAO_PREENCHIDA = {
  classificacaoProtecao: 'PESSOAL',
  hipoteseLegal: 'EXECUCAO_POLITICAS_PUBLICAS',
  finalidadeTratamento: 'Conferir o documento do candidato.',
};

/** As dez categorias semeadas pelo cadastro. */
export const CATEGORIAS: readonly CategoriaDocumentoDto[] = [
  ['IDENTIFICACAO', 'Identificação', 1],
  ['ESCOLARIDADE', 'Escolaridade', 2],
  ['TITULACAO_EXPERIENCIA', 'Titulação e experiência', 3],
  ['RENDA', 'Renda', 4],
  ['RESIDENCIA', 'Residência', 5],
  ['RACA_ETNIA', 'Raça/etnia', 6],
  ['SAUDE', 'Saúde', 7],
  ['DOCUMENTO_PROCESSUAL', 'Documento processual', 8],
  ['PRODUCAO_AVALIATIVA', 'Produção avaliativa', 9],
  ['OUTROS', 'Outros', 10],
].map(([codigo, nome, ordem]) => ({
  id: `ca7e0000-0000-7000-8000-${String(ordem).padStart(12, '0')}`,
  codigo: codigo as string,
  nome: nome as string,
  descricao: null,
  ordem: ordem as number,
  criadoEm: '2026-01-01T00:00:00Z',
}));

export const rg: TipoDocumentoDto = {
  id: '01960000-0000-7000-0000-0000000000d1',
  codigo: 'RG',
  nome: 'Registro Geral',
  descricao: 'Documento de identificação civil.',
  categoria: 'IDENTIFICACAO',
  formatosAceitos: [Formato.PDF, Formato.JPEG],
  tamanhoMaximoBytes: 10 * 1024 * 1024,
  tamanhoMaximoFormatado: '10 MB',

  ...PROTECAO_PREENCHIDA,
  classificacaoProtecao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal'),
  hipoteseLegal: codigoComRotulo(
    HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
    'Execução de políticas públicas',
  ),
  protecaoAprovada: true,
  criadoEm: '2026-06-10T12:00:00Z',
};

/** Tipo gravado com proteção sensível e uma hipótese que só a classificação sensível admite. */
export const antigoComProtecaoSensivel: TipoDocumentoDto = {
  ...rg,
  classificacaoProtecao: codigoComRotulo(
    ClassificacaoDeProtecaoCodigo.SENSIVEL,
    'Pessoal sensível',
  ),
  hipoteseLegal: codigoComRotulo(
    HipoteseLegalTratamentoCodigo.INTERESSE_LEGITIMO,
    'Interesse legítimo',
  ),
};

export const laudo: TipoDocumentoDto = {
  ...rg,
  id: '01960000-0000-7000-0000-0000000000d2',
  codigo: 'LAUDO_MEDICO',
  nome: 'Laudo médico — PcD',
  descricao: null,
  categoria: 'SAUDE',
  formatosAceitos: [Formato.PDF],
  tamanhoMaximoBytes: 10 * 1024 * 1024,
  tamanhoMaximoFormatado: '10 MB',

  criadoEm: '2026-06-11T12:00:00Z',
};

/** Tipo numa das categorias que o roster escrito à mão não conhecia. */
export const diploma: TipoDocumentoDto = {
  ...laudo,
  id: '01960000-0000-7000-0000-0000000000d3',
  codigo: 'DIPLOMA_GRADUACAO',
  nome: 'Diploma de graduação',
  categoria: 'TITULACAO_EXPERIENCIA',
  formatosAceitos: [Formato.PDF],
  criadoEm: '2026-08-30T12:00:00Z',
};

/** Tipo cuja categoria saiu do cadastro depois de já tê-lo classificado. */
export const orfao: TipoDocumentoDto = {
  ...laudo,
  id: '01960000-0000-7000-0000-0000000000d4',
  codigo: 'CERTIDAO_MILITAR',
  nome: 'Certidão militar',
  categoria: 'DOCUMENTO_MILITAR',
  criadoEm: '2026-08-30T13:00:00Z',
};

const APROVACAO_PENDENTE: ItemDaProtecaoDoCatalogoDto['aprovacao'] = {
  situacao: { codigo: SituacaoDaAprovacaoCodigo.PENDENTE, rotulo: 'Pendente' },
  ciclo: 0,
  solicitadaEm: null,
  decididaEm: null,
  classificacaoRecomendada: null,
  justificativa: null,
  aceitaEm: null,
  manifestadaEm: null,
  manifestacaoDesfavoravel: false,
  manifestacoesNoCiclo: 0,
};

/** Um item do que aguarda a proteção de dados, com a situação dada. */
export const pendencia = (
  tipo: TipoDocumentoDto,
  aprovacao: Partial<ItemDaProtecaoDoCatalogoDto['aprovacao']>,
): ItemDaProtecaoDoCatalogoDto => ({
  tipo: 'TIPO_DOCUMENTO',
  id: tipo.id,
  codigo: tipo.codigo,
  nome: tipo.nome,
  classificacaoProtecao: tipo.classificacaoProtecao,
  finalidadeTratamento: tipo.finalidadeTratamento,
  hipoteseLegal: tipo.hipoteseLegal,
  aprovacao: { ...APROVACAO_PENDENTE, ...aprovacao },
});
