import { OPERADOR_ALGUM_DE, OPERADOR_IGUAL } from '../valor-do-enum';

/**
 * A regra de aplicabilidade de cada modalidade, como a api a congela na oferta: a ampla
 * concorrência para todos, cada cota da Lei 12.711 pela opção pelas cotas e pelas condições da
 * própria cota, e a reserva de pessoa com deficiência para quem tem deficiência e quer concorrer
 * a ela, tenha optado ou não pelas cotas da lei.
 */
export const REGRAS_DE_APLICABILIDADE = {
  AC: [],
  LI_EP: [[{ dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true }]],
  LB_EP: [
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'BAIXA_RENDA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_RENDA', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
  LI_PPI: [
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'COR_RACA', operador: OPERADOR_ALGUM_DE, valor: ['PRETA', 'PARDA'] },
      { dado: 'CONCORRER_PPI', operador: OPERADOR_IGUAL, valor: true },
    ],
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'COR_RACA', operador: OPERADOR_IGUAL, valor: 'INDIGENA' },
      { dado: 'INDIGENA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_PPI', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
  LB_PPI: [
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'COR_RACA', operador: OPERADOR_ALGUM_DE, valor: ['PRETA', 'PARDA'] },
      { dado: 'CONCORRER_PPI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'BAIXA_RENDA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_RENDA', operador: OPERADOR_IGUAL, valor: true },
    ],
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'COR_RACA', operador: OPERADOR_IGUAL, valor: 'INDIGENA' },
      { dado: 'INDIGENA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_PPI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'BAIXA_RENDA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_RENDA', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
  LI_Q: [
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'QUILOMBOLA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_Q', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
  LB_Q: [
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'QUILOMBOLA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_Q', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'BAIXA_RENDA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_RENDA', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
  LI_PCD: [
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'PCD', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_PCD', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
  LB_PCD: [
    [
      { dado: 'OPTOU_PELAS_COTAS_DA_LEI', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'PCD', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_PCD', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'BAIXA_RENDA', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_RENDA', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
  AC_PCD: [
    [
      { dado: 'PCD', operador: OPERADOR_IGUAL, valor: true },
      { dado: 'CONCORRER_PCD', operador: OPERADOR_IGUAL, valor: true },
    ],
  ],
} as const;

/**
 * O que o processo ainda configura de derivação: o egresso de escola pública, da escolaridade. A
 * modalidade do candidato e a opção pelas cotas a api deriva das modalidades ofertadas.
 */
export const DERIVACOES_DA_MEDICINA = [
  {
    codigoDado: 'EGRESSO_ESCOLA_PUBLICA',
    regras: [
      {
        ordem: 0,
        contribui: null,
        quando: [
          [
            {
              dado: 'ONDE_CURSOU_EM',
              operador: OPERADOR_ALGUM_DE,
              valor: ['SOMENTE_PUBLICA', 'COMUNITARIA_CAMPO', 'PUBLICA_E_COMUNITARIA'],
            },
          ],
          [
            {
              dado: 'FORMA_CONCLUSAO_EM',
              operador: OPERADOR_ALGUM_DE,
              valor: ['ENCCEJA', 'PROFICIENCIA', 'ENEM'],
            },
            { dado: 'ONDE_CURSOU_EM', operador: OPERADOR_IGUAL, valor: 'CERTIFICACAO' },
          ],
        ],
      },
    ],
  },
] as const;
