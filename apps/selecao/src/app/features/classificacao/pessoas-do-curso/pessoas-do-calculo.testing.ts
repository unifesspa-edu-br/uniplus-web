import { SituacaoNoCursoCodigo, type PessoaDoCalculoDto } from '@uniplus/shared-data/selecao';

/* Pessoas fictícias dos casos preparados para a conferência da classificação. */

const AC = { codigo: 'AC', nome: 'Ampla concorrência' };
const LB_PCD = { codigo: 'LB_PCD', nome: 'Baixa renda, pessoa com deficiência' };
const LB_PPI = { codigo: 'LB_PPI', nome: 'Baixa renda, pretos, pardos e indígenas' };

const MARTA: PessoaDoCalculoDto = {
  inscricaoId: 'inscricao-005',
  numeroInscricao: '2027-000005',
  nome: 'Marta',
  opcao: 1,
  eliminada: false,
  posicao: 5,
  notaFinal: 740,
  notaSemAcrescimo: 740,
  acrescimoAplicado: false,
  situacao: { codigo: SituacaoNoCursoCodigo.CLASSIFICADA, rotulo: 'Classificada' },
  modalidades: [AC],
  vaga: { modalidadeDaVaga: AC, modalidadeUtilizada: AC, remanejada: false },
  colocacoesNaListaDeEspera: [],
  desempate: null,
  empateSemCriterio: null,
  causasDaEliminacao: [],
};

export function pessoa(extra: Partial<PessoaDoCalculoDto> = {}): PessoaDoCalculoDto {
  return { ...MARTA, ...extra };
}

/** Recebe, pela ordem de remanejamento, a vaga que ninguém da modalidade disputou. */
export const VAGA_REMANEJADA = pessoa({
  inscricaoId: 'inscricao-025',
  numeroInscricao: '2027-000025',
  nome: 'Nara',
  modalidades: [AC, LB_PPI],
  vaga: { modalidadeDaVaga: LB_PCD, modalidadeUtilizada: LB_PPI, remanejada: true },
});

export const ELIMINADO_POR_FALTA = pessoa({
  inscricaoId: 'inscricao-030',
  numeroInscricao: '2027-000030',
  nome: 'Caio',
  eliminada: true,
  posicao: null,
  notaFinal: null,
  notaSemAcrescimo: null,
  acrescimoAplicado: null,
  situacao: { codigo: SituacaoNoCursoCodigo.ELIMINADA, rotulo: 'Eliminada' },
  vaga: null,
  causasDaEliminacao: [
    {
      edicao: '2026',
      zeroPorAusencia: false,
      causas: [{ codigo: 'FALTA', rotulo: 'Falta', descricao: 'Falta em dia de prova' }],
    },
  ],
});

/** O vocabulário das situações como a API o devolve, na ordem dela. */
export const SITUACOES_DO_VOCABULARIO = [
  ['ELIMINADA', 'Eliminada'],
  ['CLASSIFICADA', 'Classificada'],
  ['EM_DISPUTA', 'Em disputa pela última vaga'],
  ['LISTA_DE_ESPERA', 'Na lista de espera'],
  ['CLASSIFICADA_EM_OUTRO_CURSO', 'Classificada em outro curso'],
  ['RESULTADO_NAO_DEFINIDO', 'Resultado ainda não definido'],
  ['NAO_CLASSIFICADA', 'Não classificada'],
].map(([codigo, rotulo]) => ({ codigo, rotulo }));
