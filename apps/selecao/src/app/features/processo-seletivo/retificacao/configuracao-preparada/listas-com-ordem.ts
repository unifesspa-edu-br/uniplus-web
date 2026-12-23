/**
 * As listas do documento em que a posição do item tem efeito: a API a guarda e a usa ao aplicar ou ao
 * mostrar a configuração. Nas outras, ela ordena os itens por conta própria ou só os consulta pelo
 * código, e a mesma lista em outra ordem não é mudança.
 */
export const LISTAS_COM_ORDEM: readonly string[] = [
  'cronograma.fases',
  'cronograma.fases.assinantes',
  'cronograma.fases.bancasRequeridas',
  'cronograma.fases.bancasRequeridas.itensDeConferencia',
  'cronograma.fases.publicacoesPrevistas.bancasQuePublicamChaves',
  'cronograma.fases.regraDeHomologacao.alternativas',
  'cronograma.fases.regraDeHomologacao.alternativas.condicoes',
  'etapas',
  'etapas.bancas',
  'etapas.bancas.itensDeConferencia',
  'etapas.escalaDeAtendimento',
  'etapas.itensDeAvaliacao',
  'etapas.publicacoesPrevistas.bancasQuePublicamChaves',
  'formularios',
  'formularios.paginas',
  'formularios.termos',
  'coleta.calculosDosDados.regras',
  'coleta.opcoesDosDados.opcoes',
  'classificacao.criteriosDeDesempate',
  'classificacao.criteriosDeDesempate.parametros.areas',
  'documentosExigidos.regrasDeComprovacao',
  'documentosExigidos.regrasDeComprovacao.itens',
  'ordemDeRemanejamento.destinos',
  'preenchimentoDasVagas.ordemDeOcupacao',
  'preenchimentoDasVagas.quadroDeRemanejamento.destinos',
  'provaPresencial.municipios',
];

/** A regra de comprovação pode conter outras, e a lista de cada nível é a mesma do contrato. */
export function temOrdem(caminho: string): boolean {
  return LISTAS_COM_ORDEM.includes(caminho.replace(/(\.itens)+/, '.itens'));
}
