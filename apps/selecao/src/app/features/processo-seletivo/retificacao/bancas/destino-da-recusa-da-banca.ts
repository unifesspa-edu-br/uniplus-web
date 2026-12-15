type DestinoDaRecusa = 'tipo' | 'composicao' | 'limite' | 'forma' | 'liberacao' | 'modalidades';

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
};

export function destinoDaRecusaDaBanca(codigo: string): DestinoDaRecusa | undefined {
  return destinos[codigo.replace(/^uniplus\.selecao\./, '')];
}
