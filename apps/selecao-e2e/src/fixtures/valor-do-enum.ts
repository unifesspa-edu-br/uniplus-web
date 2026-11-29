import type { EtapaProcessoDto, FaseCronogramaDto } from '@uniplus/shared-data/selecao';

export function valorDoEnum<Codigo extends string>(codigo: Codigo, rotulo: string) {
  return { codigo, rotulo };
}

export function situacaoDoProcesso(status: string) {
  return valorDoEnum(status.toUpperCase(), status === 'rascunho' ? 'Rascunho' : 'Publicado');
}

export const ORIGEM_NO_EDITAL = valorDoEnum(
  'NO_EDITAL' as FaseCronogramaDto['faseCanonica']['origemData']['codigo'],
  'No edital',
);
export const PAPEL_PRELIMINAR = valorDoEnum(
  'PRELIMINAR' as NonNullable<
    FaseCronogramaDto['publicacoes']['produtos'][number]['papel']
  >['codigo'],
  'Preliminar',
);
export const PAPEL_DEFINITIVO = valorDoEnum(
  'DEFINITIVO' as NonNullable<
    FaseCronogramaDto['publicacoes']['produtos'][number]['papel']
  >['codigo'],
  'Definitivo',
);
export const PUBLICACAO_DO_ATO = valorDoEnum(
  'PUBLICACAO_DO_ATO' as EtapaProcessoDto['publicacoes']['recursos'][number]['ancora']['codigo'],
  'Publicação do ato',
);

/** Os operadores de condição como a leitura os devolve, com o rótulo do contrato. */
export const OPERADOR_IGUAL = valorDoEnum('IGUAL', 'é igual a');
export const OPERADOR_ALGUM_DE = valorDoEnum('ALGUM_DE', 'é um de');

/** A obrigatoriedade do campo coletado como a leitura a devolve. */
export const SEMPRE_OBRIGATORIO = valorDoEnum('SEMPRE', 'Sempre obrigatório');
export const NUNCA_OBRIGATORIO = valorDoEnum('NUNCA', 'Nunca obrigatório');

/** O tipo e o bloco das páginas do formulário como a leitura os devolve. */
export const PAGINA_SECAO = valorDoEnum('SECAO', 'Seção');
export const PAGINA_BLOCO = valorDoEnum('BLOCO', 'Bloco do sistema');
export const BLOCO_REVISAO_E_ACEITE = valorDoEnum('REVISAO_E_ACEITE', 'Revisão e aceite');

/** A restrição de opções permitidas como a leitura a devolve. */
export const RESTRICAO_OPCOES_PERMITIDAS = valorDoEnum('OPCOES_PERMITIDAS', 'Opções permitidas');

const ROTULOS_DOS_TIPOS_DE_CAMPO = {
  NUMERO: 'Número',
  SIM_OU_NAO: 'Sim ou não',
  ESCOLHA_UNICA: 'Escolha de um valor',
  ESCOLHA_MULTIPLA: 'Escolha de vários valores',
  TEXTO: 'Texto',
  DATA: 'Data',
  ENDERECO: 'Endereço',
  MUNICIPIO: 'Município',
} as const;

/** O tipo de campo como a leitura o devolve, com o rótulo do contrato. */
export function tipoDeCampo<Codigo extends keyof typeof ROTULOS_DOS_TIPOS_DE_CAMPO>(
  codigo: Codigo,
) {
  return valorDoEnum(codigo, ROTULOS_DOS_TIPOS_DE_CAMPO[codigo]);
}
