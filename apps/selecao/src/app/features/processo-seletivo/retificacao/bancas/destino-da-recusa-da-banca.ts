export type DestinoDaRecusa =
  | 'tipo'
  | 'composicao'
  | 'limite'
  | 'forma'
  | 'liberacao'
  | 'modalidades'
  | 'pagina';

const destinos: Readonly<Record<string, DestinoDaRecusa>> = {
  'banca.papel_incompativel_com_etapa_de_conferencia': 'tipo',
  'banca.faixa_de_integrantes_invalida': 'composicao',
  'banca.integrantes_exatos_com_faixa': 'composicao',
  'banca.faixa_exige_ato_individual_sem_votacao': 'composicao',
  'banca.limite_de_cadastros_invalido': 'limite',
  'banca.forma_da_sessao_incoerente': 'forma',
  'banca.liberacao_da_declaracao_incoerente': 'liberacao',
  'banca.modalidade_sem_atendimento': 'modalidades',
  'banca.competencias_sobrepostas': 'modalidades',
  'banca.modalidade_da_convocacao_desconhecida': 'modalidades',
  'banca.modalidade_da_convocacao_repetida': 'modalidades',
  'banca.consequencia_da_ausencia_invalida': 'pagina',
  'banca.consequencia_da_ausencia_so_em_banca_que_avalia_o_merito': 'pagina',
  'banca.forma_de_atribuicao_invalida': 'composicao',
  'banca.integrantes_invalidos': 'composicao',
  'banca.suplentes_invalidos': 'composicao',
  'banca.integrantes_abaixo_do_minimo': 'composicao',
  'banca.criterio_obrigatorio': 'pagina',
  'banca.desempate_nao_se_aplica': 'pagina',
  'banca.desempate_obrigatorio': 'pagina',
  'banca.encerramento_obrigatorio': 'pagina',
  'banca.modo_de_deliberacao_invalido': 'pagina',
  'banca.quorum_fora_do_intervalo': 'pagina',
  'banca.quorum_incoerente': 'pagina',
  'banca.regra_de_deliberacao_obrigatoria': 'pagina',
  'banca.sem_unanimidade_nao_se_aplica': 'pagina',
  'banca.sem_unanimidade_obrigatoria': 'pagina',
  'banca.votacao_do_recurso_incompleta': 'pagina',
  'banca.candidatos_atendidos_em_banca_de_recursos': 'pagina',
  'banca.etapa_com_banca_da_segunda_instancia_sem_recurso_para_julgar': 'pagina',
  'banca.etapa_com_mais_de_uma_banca_da_segunda_instancia': 'pagina',
  'banca.etapa_sem_banca_da_segunda_instancia': 'pagina',
  'banca.fase_com_banca_da_segunda_instancia_sem_recurso_para_julgar': 'pagina',
  'banca.fase_com_mais_de_uma_banca_da_segunda_instancia': 'pagina',
  'banca.fase_sem_banca_da_segunda_instancia': 'pagina',
  'banca.id_duplicado': 'pagina',
  'banca.tipo_exige_mais_de_uma_banca': 'pagina',
  'banca.tipo_nao_admite_instancia_superior': 'pagina',
};

export function destinoDaRecusaDaBanca(codigo: string): DestinoDaRecusa | undefined {
  return destinos[codigo.replace(/^uniplus\.selecao\./, '')];
}
