import {
  BLOCO_REVISAO_E_ACEITE,
  NUNCA_OBRIGATORIO,
  PAGINA_BLOCO,
  PAGINA_SECAO,
  valorDoEnum,
} from './valor-do-enum';
import { campoColetado } from './campo-coletado';
import { CAMPOS_DAS_MODALIDADES_DA_MEDICINA } from './medicina/formulario-das-modalidades';
import { PROCESSO_DA_MEDICINA } from './vagas-da-medicina';

/**
 * O processo da Medicina 2027 publicado, com o que os passos lidos como texto mostram: a taxa
 * com fundamentos de isenção, o atendimento especializado e o formulário de
 * inscrição. Os valores têm a forma do detalhe que a api devolve; o resto do agregado é o da
 * fixture de Vagas.
 *
 * Só dado de catálogo e de configuração do certame: nenhum dado de candidato.
 */
export const PROCESSO_PUBLICADO_DA_MEDICINA = {
  ...PROCESSO_DA_MEDICINA,
  situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
  identificadorLegivel: 'medicina-2027',
  configuracaoTaxaInscricao: {
    cobra: true,
    valor: 120.5,
    fundamentos: [
      { codigo: 'CADASTRO_UNICO', rotulo: 'Cadastro Único' },
      { codigo: 'DOACAO_MEDULA_OSSEA', rotulo: 'Doação de medula óssea' },
    ],
  },
  atendimentoEspecializado: {
    condicoes: [
      {
        condicaoOrigemId: '01a0d640-0000-7000-8000-000000000001',
        condicaoCodigo: 'PCD',
        condicaoNome: 'Pessoa com deficiência',
      },
      {
        condicaoOrigemId: '01a0d640-0000-7000-8000-000000000002',
        condicaoCodigo: 'LACTANTE',
        condicaoNome: 'Lactante',
      },
    ],
    recursos: [
      {
        recursoOrigemId: '01a0d640-0000-7000-8000-000000000011',
        recursoCodigo: 'PROVA_AMPLIADA',
        recursoNome: 'Prova ampliada',
      },
      {
        recursoOrigemId: '01a0d640-0000-7000-8000-000000000012',
        recursoCodigo: 'LEDOR',
        recursoNome: 'Ledor',
      },
    ],
    tiposDeficiencia: [
      {
        tipoDeficienciaOrigemId: '01a0d640-0000-7000-8000-000000000021',
        tipoDeficienciaNome: 'Deficiência visual',
      },
    ],
  },
  formularios: [
    {
      codigo: 'INSCRICAO',
      faseId: null,
      obrigatorio: true,
      consequenciaDaFaltaDeEnvio: null,
      titulo: 'Inscrição — Processo Seletivo de Medicina 2027',
      modeloOrigem: null,
      paginas: [
        {
          codigo: 'SECAO_1',
          ordem: 0,
          tipo: PAGINA_SECAO,
          bloco: null,
          apresentacao: { titulo: 'Dados do certame', descricao: null, aviso: null },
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
      coleta: {
        itens: [
          campoColetado({
            fatoCodigo: 'COR_RACA',
            ordem: 0,
            rotulo: 'Cor ou raça',
            tipoDeCampo: 'ESCOLHA_UNICA',
          }),
          campoColetado({
            fatoCodigo: 'RENDA_FAMILIAR_PER_CAPITA_ATE_UM_SALARIO_MINIMO',
            ordem: 1,
            rotulo: 'Renda familiar per capita igual ou inferior a um salário mínimo',
            tipoDeCampo: 'SIM_OU_NAO',
            obrigatoriedade: { tipo: NUNCA_OBRIGATORIO, predicado: null },
          }),
          // As perguntas que as regras das modalidades fazem, depois dos dois campos acima.
          ...CAMPOS_DAS_MODALIDADES_DA_MEDICINA.map((campo) => ({
            ...campo,
            ordem: campo.ordem + 2,
          })),
        ],
        grupos: [],
      },
      termos: [],
    },
  ],
  referenciaTemporalFatos: {
    tipo: valorDoEnum('DATA_ESPECIFICA', 'Data específica'),
    data: '2027-01-15',
    faseId: null,
  },
} as const;

/** Os fundamentos de isenção do catálogo, pelos quais o passo nomeia os códigos gravados. */
export const FUNDAMENTOS_DE_ISENCAO = [
  {
    codigo: 'CADASTRO_UNICO',
    nome: 'Inscrição no CadÚnico',
    descricao: 'Candidato inscrito no Cadastro Único para Programas Sociais.',
  },
  {
    codigo: 'DOACAO_MEDULA_OSSEA',
    nome: 'Doação de medula óssea',
    descricao: 'Candidato doador de medula óssea.',
  },
] as const;

/** O tipo do processo como o catálogo de Configuração o devolve. */
export const TIPOS_DE_PROCESSO = [
  {
    id: PROCESSO_DA_MEDICINA.tipoProcesso.origemId,
    codigo: PROCESSO_DA_MEDICINA.tipoProcesso.codigo,
    nome: PROCESSO_DA_MEDICINA.tipoProcesso.nome,
    descricao: 'Processo seletivo próprio para o curso de Medicina.',
    ativo: true,
    criadoEm: '2026-09-01T00:00:00Z',
  },
] as const;
