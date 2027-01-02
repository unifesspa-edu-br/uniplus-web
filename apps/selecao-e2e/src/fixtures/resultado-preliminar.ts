import type {
  ConferenciaDoResultadoPreliminar,
  PessoaDoResultadoPreliminar,
  ResultadoPreliminarDaChamada,
} from '@uniplus/shared-data/selecao';

/** Um resultado preliminar fictício de uma chamada, com uma banca ainda devendo avaliações. */

type Analise = NonNullable<PessoaDoResultadoPreliminar['analises']>[number];
type Participacao = NonNullable<PessoaDoResultadoPreliminar['participacao']>;

export const PRODUTO_DO_RESULTADO = 'Resultado preliminar da habilitação';

export const CHAMADA_COM_RESULTADO: ResultadoPreliminarDaChamada = {
  faseId: '01960000-0000-7000-0000-0000000000f3',
  faseNome: 'Habilitação',
  chamadaId: '01960000-0000-7000-0000-0000000000c1',
  chamadaNumero: 1,
  ciclo: 1,
  produto: { produtoId: '01960000-0000-7000-0000-0000000000e1', nome: PRODUTO_DO_RESULTADO },
  situacao: {
    codigo: 'EM_AVALIACAO' as ResultadoPreliminarDaChamada['situacao']['codigo'],
    rotulo: 'Em avaliação',
  },
};

export const CONFERENCIA_DA_CHAMADA: ConferenciaDoResultadoPreliminar = {
  chamadaId: CHAMADA_COM_RESULTADO.chamadaId,
  chamadaNumero: 1,
  faseNome: 'Habilitação',
  ciclo: 1,
  fimDoEnvio: '2027-02-05T02:59:00Z',
  inicioDaFase: null,
  produto: CHAMADA_COM_RESULTADO.produto,
  bancas: [
    {
      bancaId: '01960000-0000-7000-0000-0000000000b1',
      nome: 'Análise documental 1',
      total: 40,
      concluidas: 40,
      faltam: 0,
    },
    {
      bancaId: '01960000-0000-7000-0000-0000000000b2',
      nome: 'Heteroidentificação 1',
      total: 12,
      concluidas: 10,
      faltam: 2,
    },
  ],
  totalDePessoas: 45,
  contaPodeVerPessoas: true,
  politicaDeDivulgacao: {
    numeroDaVersao: 1,
    camposPublicos: ['NOME', 'NUMERO_INSCRICAO'],
    justificativa: null,
  },
  semEnvio: 3,
  aguardamEncaminhamento: { esperandoBanca: 2, naoDeterminado: 1 },
  prazoPrevisto: { inicio: '2027-02-12T12:00:00Z', fim: '2027-02-16T12:00:00Z' },
  impedimentos: [],
};

export const CAMPOS_DIVULGAVEIS = [
  { codigo: 'NOME', nome: 'Nome completo' },
  { codigo: 'NUMERO_INSCRICAO', nome: 'Número da inscrição' },
];

export const PESSOA_INDEFERIDA: PessoaDoResultadoPreliminar = {
  numeroInscricao: '2027-000001',
  participacao: { codigo: 'AVALIADA' as Participacao['codigo'], rotulo: 'Avaliada' },
  analises: [
    {
      assunto: {
        codigo: 'BANCA_ANALISE_DOCUMENTAL' as Analise['assunto']['codigo'],
        rotulo: 'Análise documental',
      },
      situacao: { codigo: 'INDEFERIDA' as Analise['situacao']['codigo'], rotulo: 'Indeferida' },
      motivos: [{ codigo: 'M1', descricao: 'Documento ilegível', itensDoEdital: ['9.33.1'] }],
    },
  ],
};
