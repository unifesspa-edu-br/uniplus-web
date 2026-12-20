export const MOTIVO_DA_IMPORTACAO_SEM_EDICAO = {
  id: 'notas-importacao-ajuda',
  texto: 'Escolha a edição do ENEM para importar.',
} as const;
export const MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO = {
  id: 'notas-importacao-sem-envio',
  texto: 'Gere o envio ao INEP desta edição antes de importar o retorno.',
} as const;
export const MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO = {
  id: 'notas-importacao-envios-lendo',
  texto: 'Aguarde a lista de envios ao INEP carregar.',
} as const;
export const MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS = {
  id: 'notas-importacao-envios-falha',
  texto:
    'Não foi possível carregar a lista de envios ao INEP. Use «Tentar novamente» no aviso acima.',
} as const;
export const MOTIVO_DA_IMPORTACAO_EM_ANDAMENTO = {
  id: 'notas-importacao-andamento',
  texto: 'Aguarde a importação das notas terminar.',
} as const;

export const MOTIVOS_DA_IMPORTACAO = [
  MOTIVO_DA_IMPORTACAO_SEM_EDICAO,
  MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO,
  MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS,
  MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO,
] as const;
