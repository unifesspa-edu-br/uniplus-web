import type { CatalogoMockado } from '../support/responder';

export const CONSEQUENCIAS_DO_DESCUMPRIMENTO = [
  {
    codigo: 'ELIMINA_DO_PROCESSO',
    rotulo: 'Eliminação do processo',
    descricao: 'Elimina do processo.',
  },
  {
    codigo: 'RETIRA_A_MODALIDADE',
    rotulo: 'Retirada da modalidade',
    descricao: 'Retira a modalidade.',
  },
  {
    codigo: 'RETIRA_O_ACRESCIMO',
    rotulo: 'Retirada só do acréscimo',
    descricao: 'Retira o acréscimo.',
  },
  {
    codigo: 'SEM_EFEITO_NO_RESULTADO',
    rotulo: 'Sem efeito no resultado',
    descricao:
      'O documento continua avaliado e validado pela banca; o não envio ou a não aceitação não muda o resultado da pessoa candidata.',
  },
];

export const VOCABULARIOS_DA_COMPROVACAO: readonly CatalogoMockado[] = [
  [
    'selecao/vocabularios/escolhas-prazo-emissao',
    [
      { codigo: 'SEM_PRAZO', rotulo: 'Sem prazo' },
      { codigo: 'COM_PRAZO', rotulo: 'Com prazo' },
    ],
  ],
  [
    'selecao/vocabularios/escolhas-validade',
    [
      { codigo: 'NAO_EXIGE_DOCUMENTO_VALIDO', rotulo: 'Não exige documento válido' },
      { codigo: 'EXIGE_DOCUMENTO_VALIDO', rotulo: 'Exige documento válido' },
    ],
  ],
  [
    'selecao/vocabularios/unidades-prazo-emissao',
    [
      { codigo: 'DIAS', rotulo: 'Dias' },
      { codigo: 'MESES', rotulo: 'Meses' },
      { codigo: 'ANOS', rotulo: 'Anos' },
    ],
  ],
  [
    'selecao/vocabularios/tipos-data-referencia',
    [
      { codigo: 'FIM_DAS_INSCRICOES', rotulo: 'Fim das inscrições' },
      { codigo: 'INICIO_DA_FASE', rotulo: 'Início da fase' },
      { codigo: 'FIM_DA_FASE', rotulo: 'Fim da fase' },
      { codigo: 'DATA_ESPECIFICA', rotulo: 'Data específica' },
      { codigo: 'DATA_DA_APRESENTACAO', rotulo: 'Data da apresentação' },
    ],
  ],
  [
    'selecao/vocabularios/efeitos-analise-documento',
    [
      { codigo: 'RECUSAR_DOCUMENTO', rotulo: 'Recusar documento' },
      { codigo: 'ACEITAR_COM_AVISO', rotulo: 'Aceitar com aviso' },
    ],
  ],
  [
    'selecao/vocabularios/formas-comprovacao',
    [
      { codigo: 'DOCUMENTO', rotulo: 'Documento' },
      { codigo: 'TODOS_OS_ITENS', rotulo: 'Todos estes' },
      { codigo: 'QUANTIDADE_MINIMA_DE_ITENS', rotulo: 'Quantidade mínima' },
    ],
  ],
  [
    'selecao/vocabularios/formatos-permitidos',
    [
      { codigo: 'PDF', rotulo: 'PDF' },
      { codigo: 'PNG', rotulo: 'PNG' },
    ],
  ],
  [
    'selecao/vocabularios/criterios-distincao-apresentacoes',
    [{ codigo: 'COMPETENCIA_MENSAL', rotulo: 'Competência mensal' }],
  ],
  ['selecao/vocabularios/consequencias-do-descumprimento', CONSEQUENCIAS_DO_DESCUMPRIMENTO],
];
