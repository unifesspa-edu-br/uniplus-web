import {
  TipoPaginaFormularioCodigo,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
  type FormularioApresentado,
} from '@uniplus/shared-data/configuracao';

const SEMPRE = { tipo: 'SEMPRE', predicado: null };
const regrasDoCampo = (obrigatoriedade: object, exibicao: unknown = null): object => ({
  exibicao,
  obrigatoriedade,
  restricoes: [],
  impedimento: null,
});

/** O formulário apresentado mínimo de um modelo: uma página com um campo. */
export const APRESENTACAO = {
  titulo: null,
  paginas: [
    {
      codigo: 'DADOS',
      codigoNasRegras: 'DADOS',
      ordem: 0,
      tipo: { codigo: TipoPaginaFormularioCodigo.SECAO, rotulo: 'Seção' },
      bloco: null,
      apresentacao: { titulo: 'Dados', descricao: null, aviso: null },
    },
  ],
  termos: [],
  coleta: {
    itens: [
      {
        dadoCodigo: 'NOME_SOCIAL',
        ordem: 0,
        paginaCodigo: 'DADOS',
        apresentacao: {
          rotulo: 'Nome social',
          tipoDeCampo: { codigo: TipoDeCampoCodigo.TEXTO, rotulo: 'Texto' },
          ajuda: null,
          pedirConfirmacao: false,
        },
        formato: null,
        valoresSelecionaveis: null,
      },
    ],
    grupos: [],
  },
  regras: {
    paginas: [
      {
        codigo: 'DADOS',
        exibicao: null,
        itens: [
          {
            dadoCodigo: 'NOME_SOCIAL',
            regras: {
              obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.NUNCA, predicado: null },
              exibicao: null,
              restricoes: [],
              impedimento: null,
            },
            oferta: null,
            formato: null,
          },
        ],
        grupos: [],
      },
    ],
    termos: [],
    derivacoes: [],
    agregados: [],
  },
  pressupostos: { dados: [], datasDeReferenciaDosDados: [], fusoDoEnvio: null },
} satisfies FormularioApresentado;

/** Um caso do corpus: regras e respostas, sem apresentação. */
export const CASO = {
  descricao: 'Endereço urbano esconde a aldeia.',
  regras: {
    paginas: [
      {
        codigo: 'DADOS',
        exibicao: null,
        itens: [
          {
            dadoCodigo: 'TIPO_ENDERECO',
            regras: regrasDoCampo(SEMPRE),
            oferta: ['ALDEIA', 'URBANO'],
            formato: null,
          },
          {
            dadoCodigo: 'NOME_ALDEIA',
            regras: regrasDoCampo(SEMPRE, [
              [{ dado: 'TIPO_ENDERECO', operador: 'IGUAL', valor: 'ALDEIA' }],
            ]),
            oferta: null,
            formato: null,
          },
        ],
        grupos: [],
      },
    ],
    termos: [],
    derivacoes: [],
    agregados: [],
  },
  respostas: { TIPO_ENDERECO: 'URBANO' },
  grupos: {},
  paginasConcluidas: [],
  pressupostos: {},
};
