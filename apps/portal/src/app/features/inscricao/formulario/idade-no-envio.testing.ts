import { OperadorCodigo, TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';
import {
  campoColetado,
  comFormulario,
  FORMULARIO_DE_INSCRICAO_MOCK,
  item,
} from './inscricao-do-candidato.testing';

const base = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
const idade = 'IDADE_NA_DATA_DO_ENVIO';
const cin = { dado: 'DOCUMENTO', operador: OperadorCodigo.IGUAL, valor: 'CIN' };
const menor = { dado: idade, operador: OperadorCodigo.MENOR_IGUAL, valor: 59 };
const maior = { dado: idade, operador: OperadorCodigo.MAIOR_IGUAL, valor: 60 };
const sim = { dado: 'CIN_TEM_VALIDADE', operador: OperadorCodigo.IGUAL, valor: true };
const pergunta = item('CIN_TEM_VALIDADE');
const validade = item('VALIDADE_CIN');
const itensDaCin = [
  item('DOCUMENTO'),
  { ...pergunta, regras: { ...pergunta.regras, exibicao: [[cin, maior]] } },
  {
    ...validade,
    regras: {
      ...validade.regras,
      exibicao: [
        [cin, menor],
        [cin, maior, sim],
      ],
    },
  },
];

export const FORMULARIO_COM_CIN = comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
  pressupostos: {
    ...base.pressupostos,
    dados: [
      ...base.pressupostos.dados,
      { ...base.pressupostos.dados[0], dadoCodigo: idade, rotulo: 'Idade no envio' },
    ],
  },
  coleta: {
    ...base.coleta,
    itens: [
      ...base.coleta.itens,
      campoColetado('DOCUMENTO', 'Documento', TipoDeCampoCodigo.TEXTO, { ordem: 4 }),
      campoColetado(
        'CIN_TEM_VALIDADE',
        'A sua CIN tem data de validade?',
        TipoDeCampoCodigo.SIM_OU_NAO,
        { ordem: 5 },
      ),
      campoColetado('VALIDADE_CIN', 'Data de validade da CIN', TipoDeCampoCodigo.DATA, {
        ordem: 6,
      }),
    ],
  },
  regras: {
    ...base.regras,
    paginas: base.regras.paginas.map((pagina, i) =>
      i ? pagina : { ...pagina, itens: [...pagina.itens, ...itensDaCin] },
    ),
  },
});
