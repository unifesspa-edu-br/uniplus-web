import { campoColetado } from '../campo-coletado';
import {
  BLOCO_REVISAO_E_ACEITE,
  OPERADOR_ALGUM_DE,
  PAGINA_BLOCO,
  PAGINA_SECAO,
} from '../valor-do-enum';
import type { TipoRestricaoValorCodigo, FormularioDto } from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

/**
 * As perguntas que as regras das modalidades ofertadas citam, no formulário de inscrição, com as
 * que a derivação do egresso e a opção pelas cotas da lei pedem: sem elas a publicação recusa a
 * regra. Todas aparecem sempre; o processo real as exibe conforme as respostas anteriores.
 */
export const CAMPOS_DAS_MODALIDADES_DA_MEDICINA = [
  campoColetado({
    dadoCodigo: 'FORMA_CONCLUSAO_EM',
    ordem: 0,
    rotulo: 'Como você concluiu o ensino médio?',
    tipoDeCampo: 'ESCOLHA_UNICA',
  }),
  campoColetado({
    dadoCodigo: 'ONDE_CURSOU_EM',
    ordem: 1,
    rotulo: 'Onde você cursou o ensino médio?',
    tipoDeCampo: 'ESCOLHA_UNICA',
    ajuda:
      'A resposta define se você pode concorrer às vagas para quem cursou o ensino médio em escola pública.',
    restricoes: [
      {
        tipo: {
          codigo: 'OPCOES_PERMITIDAS' satisfies `${TipoRestricaoValorCodigo}`,
          rotulo: 'Opções permitidas',
        },
        minimo: null,
        maximo: null,
        entradas: [
          {
            quando: null,
            valores: [
              'COMUNITARIA_CAMPO',
              'EXTERIOR',
              'MAIS_DE_UM_FORA_DA_REDE',
              'PRIVADA',
              'PRIVADA_BOLSA_INTEGRAL',
              'PRIVADA_BOLSA_PARCIAL',
              'PUBLICA_E_COMUNITARIA',
              'PUBLICA_E_FORA_DA_REDE',
              'PUBLICA_E_PRIVADA_BOLSA_INTEGRAL',
              'SISTEMA_S',
              'SOMENTE_PUBLICA',
            ],
          },
          {
            quando: [
              [
                {
                  dado: 'FORMA_CONCLUSAO_EM',
                  operador: OPERADOR_ALGUM_DE,
                  valor: ['ENCCEJA', 'PROFICIENCIA', 'ENEM'],
                },
              ],
            ],
            valores: ['CERTIFICACAO'],
          },
        ],
        dados: null,
        dataMinima: null,
        dataMaxima: null,
      },
    ],
  }),
  campoColetado({
    dadoCodigo: 'CONCORRER_PCD',
    ordem: 2,
    rotulo: 'Deseja concorrer às vagas para pessoas com deficiência?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
  campoColetado({
    dadoCodigo: 'CONCORRER_EP',
    ordem: 3,
    rotulo: 'Deseja concorrer às vagas para quem cursou o ensino médio em escola pública?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
  campoColetado({
    dadoCodigo: 'CONCORRER_PPI',
    ordem: 4,
    rotulo: 'Deseja concorrer às vagas para pretos, pardos e indígenas?',
    tipoDeCampo: 'SIM_OU_NAO',
    ajuda: 'Para quem se autodeclara preto, pardo ou indígena.',
  }),
  campoColetado({
    dadoCodigo: 'CONCORRER_Q',
    ordem: 5,
    rotulo: 'Deseja concorrer às vagas para quilombolas?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
  campoColetado({
    dadoCodigo: 'CONCORRER_RENDA',
    ordem: 6,
    rotulo: 'Deseja concorrer às vagas com critério de renda?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
  campoColetado({
    dadoCodigo: 'PCD',
    ordem: 7,
    rotulo: 'Você é pessoa com deficiência?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
  campoColetado({
    dadoCodigo: 'INDIGENA',
    ordem: 8,
    rotulo: 'Você pertence a um povo indígena?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
  campoColetado({
    dadoCodigo: 'QUILOMBOLA',
    ordem: 9,
    rotulo: 'Você se autodeclara quilombola?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
  campoColetado({
    dadoCodigo: 'BAIXA_RENDA',
    ordem: 10,
    rotulo: 'Sua renda familiar bruta mensal por pessoa é de até um salário mínimo?',
    tipoDeCampo: 'SIM_OU_NAO',
  }),
];

/** O formulário de inscrição com as perguntas que as regras das modalidades fazem. */
export const FORMULARIO_DAS_MODALIDADES_DA_MEDICINA = {
  codigo: 'INSCRICAO',
  faseId: null,
  obrigatorio: true,
  consequenciaDaFaltaDeEnvio: null,
  titulo: null,
  modeloOrigem: null,
  paginas: [
    {
      codigo: 'SECAO_1',
      ordem: 0,
      tipo: PAGINA_SECAO,
      bloco: null,
      apresentacao: { titulo: 'Reserva de vagas', descricao: null, aviso: null },
      exibicao: null,
    },
    {
      codigo: 'REVISAO_E_ACEITE',
      ordem: 1,
      tipo: PAGINA_BLOCO,
      bloco: BLOCO_REVISAO_E_ACEITE,
      apresentacao: { titulo: 'Revisão e aceite', descricao: null, aviso: null },
      exibicao: null,
    },
  ],
  coleta: { itens: CAMPOS_DAS_MODALIDADES_DA_MEDICINA, grupos: [] },
  termos: [],
} as const satisfies JsonDaApi<FormularioDto>;
