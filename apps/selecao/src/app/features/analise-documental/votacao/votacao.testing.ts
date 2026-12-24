import {
  type VotacaoDto,
  FormaDoResultadoCodigo,
  FuncaoNaBancaCodigo,
  SentidoDoMotivoCodigo,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';

const PRESIDENCIA = {
  lugarId: 'l1',
  funcao: { codigo: FuncaoNaBancaCodigo.PRESIDENCIA, rotulo: 'Presidência' },
  nome: 'Ana Souza',
  souEu: false,
};
const INTEGRANTE = {
  lugarId: 'l2',
  funcao: { codigo: FuncaoNaBancaCodigo.INTEGRANTE, rotulo: 'Integrante' },
  souEu: true,
};

export const VOTACAO_ABERTA: VotacaoDto = {
  numeroDaVotacao: 1,
  situacao: { codigo: SituacaoDaVotacaoCodigo.ABERTA, rotulo: 'Aberta' },
  encerraSozinha: false,
  votosNecessarios: 2,
  votosRegistrados: 1,
  faltam: 1,
  lugares: [PRESIDENCIA, INTEGRANTE],
  minhaParticipacao: {
    podeVotar: true,
    impedimentosDoVoto: [],
    conduz: false,
    podeEncerrar: false,
    impedimentosDoEncerramento: [],
    podeRegistrarParecer: false,
    impedimentosDoParecer: [],
  },
};

export const APURADA: VotacaoDto = {
  ...VOTACAO_ABERTA,
  numeroDaVotacao: 2,
  votacaoAnteriorSemDecisao: 1,
  situacao: { codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER, rotulo: 'Aguarda o parecer final' },
  votosRegistrados: 2,
  faltam: 0,
  apuracao: {
    sentido: { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL, rotulo: 'Desfavorável' },
    formaDoResultado: { codigo: FormaDoResultadoCodigo.MAIORIA, rotulo: 'Maioria' },
    favoraveis: 0,
    desfavoraveis: 2,
  },
};

/** Como a presidência e o vice recebem a votação decidida: com as observações, sem autoria. */
export const APURADA_PARA_QUEM_CONDUZ: VotacaoDto = {
  ...APURADA,
  observacoes: { favoraveis: [], desfavoraveis: ['Não confere com o documento.'] },
};
