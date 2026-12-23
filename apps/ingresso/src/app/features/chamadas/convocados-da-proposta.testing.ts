import { TipoDaConvocacaoCodigo, type ConvocadoDaPropostaDto } from '@uniplus/shared-data/ingresso';

export const AC = { codigo: 'AC', nome: 'Ampla concorrência' };
export const LB_PPI = { codigo: 'LB_PPI', nome: 'Pretos, pardos e indígenas' };
export const LB_Q = { codigo: 'LB_Q', nome: 'Quilombolas' };

/** Pessoa fictícia. */
export const CONVOCADO: ConvocadoDaPropostaDto = {
  numeroInscricao: '2027-000101',
  nome: 'Helena de Teste',
  cpfMascarado: '***.999.999-**',
  notaFinal: '800.50',
  ordemDeClassificacao: 3,
  ordemDePreenchimento: 1,
  modalidadeDaConvocacao: LB_PPI,
  modalidadeDaVaga: LB_PPI,
  modalidadesConcorridas: [AC, LB_PPI],
  tipo: { codigo: TipoDaConvocacaoCodigo.VAGA, rotulo: 'Vaga' },
  solicitouFada: true,
};
