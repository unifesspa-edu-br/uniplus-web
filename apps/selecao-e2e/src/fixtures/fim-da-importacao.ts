import type {
  SituacaoDaClassificacaoDoItemCodigo,
  SituacaoDaImportacaoDasNotasDto,
} from '@uniplus/shared-data/selecao';

/** A situação da importação antes da confirmação, com uma parte ainda por receber. */
export const SITUACAO_DA_IMPORTACAO: SituacaoDaImportacaoDasNotasDto = {
  contaPodeConfirmar: true,
  confirmacao: null,
  impedimentos: [
    {
      codigo: 'uniplus.selecao.notas_do_enem.consulta_do_inep_incompleta',
      mensagem: 'Faltam partes do retorno do INEP.',
    },
  ],
  avisos: [],
  resumo: {
    inscricoes: 1001,
    edicoes: [
      {
        edicao: '2025',
        partesDoUltimoEnvio: 2,
        partesRecebidas: 1,
        consultaCompleta: false,
        conflitosSemDecisao: 0,
      },
    ],
    inscricoesSemResultadoEmNenhumaEdicao: null,
    conflitosDecididos: 0,
    conflitosSemDecisao: 0,
  },
  calculo: {
    situacao: {
      codigo: 'NAO_CALCULADA' as SituacaoDaClassificacaoDoItemCodigo,
      rotulo: 'Classificação não calculada',
    },
    calculoId: null,
  },
  conferidoEm: '2027-01-19T15:00:00Z',
};
