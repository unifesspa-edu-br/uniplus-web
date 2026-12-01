/** Os ids que o foco procura na edição do dado: a tela e a classe de edição combinam por eles. */
export const ID_DO_SALVAR_DA_DEFINICAO = 'cfg-dado-def-salvar';
export const ID_DAS_CITACOES = 'cfg-dado-def-citacoes';
export const ID_DA_RECUSA_DA_DEFINICAO = 'cfg-dado-def-recusa';
export const ID_DO_FORMULARIO_DA_DEFINICAO = 'cfg-dado-definicao';
export const ID_DO_NOVO_VALOR = 'cfg-dado-novo-valor';
export const ID_DO_TITULO_DA_LISTA = 'cfg-dados-list-title';
export const ID_DO_CADASTRO = 'cfg-dados-novo';
export const ID_DO_PONTO_DE_RESOLUCAO_DA_CRIACAO = 'cfg-dado-pontoResolucao';
export const ID_DO_PONTO_DE_RESOLUCAO_DA_DEFINICAO = 'cfg-dado-def-pontoResolucao';
export const ID_DAS_REGRAS_PADRAO = 'cfg-dado-regras';
export const ID_DO_TIPO_DE_DADO_DA_CRIACAO = 'cfg-dado-dominio';
export const ID_DO_TIPO_DE_DADO_DA_DEFINICAO = 'cfg-dado-def-dominio';
export const ID_DO_DADO_DE_MEMBRO = 'cfg-dado-dadoDeMembro';

export function idDoValor(codigo: string, parte: string): string {
  return `cfg-dado-valor-${codigo}-${parte}`;
}

export function idDaAcaoDoValor(codigo: string): string {
  return idDoValor(codigo, 'acao');
}
/** O ponto onde o foco recomeça na edição quando o dado volta a ser lido depois de uma falha. */
export const ID_DO_INICIO_DA_EDICAO = 'cfg-dado-edicao-inicio';
export const ID_DAS_REGRAS_DO_DETALHE = 'cfg-dado-detalhe-regras';
