import type {
  ConteudoDoRecursoParaABancaDto,
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  SituacaoDaEdicaoComparadaCodigo,
  SituacaoDoResultadoContestadoCodigo,
  SituacaoNoCursoCodigo,
} from '@uniplus/shared-data/selecao';

const rotulo = <T extends string>(codigo: T, texto: string) => ({ codigo, rotulo: texto });

export const CONTEUDO: ConteudoDoRecursoParaABancaDto = {
  pessoa: { nome: 'Pessoa fictícia' },
  recursos: [
    {
      versao: 1,
      apresentadaEm: '2026-12-01T12:00:00Z',
      documentos: [],
      secoes: [
        {
          codigo: 'razoes',
          titulo: 'Razões',
          grupos: [],
          itens: [
            {
              rotulo: 'Texto do recurso',
              descricao: '',
              tipo: rotulo('TEXTO' as FormaDoValorDoItemCodigo.TEXTO, 'Texto'),
              componente: rotulo('PADRAO' as ExibicaoDoValorDoItemCodigo.PADRAO, 'Padrão'),
              valor: 'Peço a conferência da nota informada.',
            },
          ],
        },
      ],
    },
  ],
  resultadoContestado: {
    situacao: rotulo('PARECER' as SituacaoDoResultadoContestadoCodigo.PARECER, 'Parecer'),
    itensDoEdital: [],
    documentos: [],
    cursos: [
      {
        nome: 'Curso fictício',
        ofertaCursoOrigemId: 'curso',
        opcao: 1,
        eliminada: false,
        posicao: null,
        notaFinal: null,
        notaSemAcrescimo: null,
        acrescimoAplicado: null,
        empateSemCriterio: null,
        situacao: rotulo('CLASSIFICADA' as SituacaoNoCursoCodigo.CLASSIFICADA, 'Classificada'),
        causas: [],
        edicoes: [
          {
            edicao: '2025',
            situacao: rotulo('VALIDA' as SituacaoDaEdicaoComparadaCodigo.VALIDA, 'Válida'),
            valor: null,
            valorSemAcrescimo: null,
            usada: true,
            motivoDaEscolha: null,
            areaDoDesempate: null,
            zeroPorAusencia: false,
            causas: [],
            notasDasAreas: [],
          },
        ],
      },
    ],
  },
};
