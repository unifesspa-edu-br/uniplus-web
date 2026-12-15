import { describe, expect, it } from 'vitest';
import { destinoDaRecusaDaBanca } from './destino-da-recusa-da-banca';

describe('destinos das recusas das bancas', () => {
  it.each([
    ['uniplus.selecao.banca.papel_incompativel_com_etapa_de_conferencia', 'tipo'],
    ['uniplus.selecao.banca.faixa_de_integrantes_invalida', 'composicao'],
    ['uniplus.selecao.banca.forma_da_sessao_incoerente', 'forma'],
    ['uniplus.selecao.banca.modalidade_da_convocacao_desconhecida', 'modalidades'],
    ['uniplus.selecao.banca.modalidade_da_convocacao_repetida', 'modalidades'],
    ['uniplus.selecao.banca.modalidade_sem_atendimento', 'modalidades'],
    ['uniplus.selecao.banca.competencias_sobrepostas', 'modalidades'],
    ['uniplus.selecao.banca.candidatos_atendidos_em_banca_de_recursos', 'pagina'],
    ['uniplus.selecao.banca.consequencia_da_ausencia_invalida', 'pagina'],
    ['uniplus.selecao.banca.consequencia_da_ausencia_so_em_banca_que_avalia_o_merito', 'pagina'],
    ['uniplus.selecao.banca.criterio_obrigatorio', 'pagina'],
    ['uniplus.selecao.banca.desempate_nao_se_aplica', 'pagina'],
    ['uniplus.selecao.banca.desempate_obrigatorio', 'pagina'],
    ['uniplus.selecao.banca.encerramento_obrigatorio', 'pagina'],
    [
      'uniplus.selecao.banca.etapa_com_banca_da_segunda_instancia_sem_recurso_para_julgar',
      'pagina',
    ],
    ['uniplus.selecao.banca.etapa_com_mais_de_uma_banca_da_segunda_instancia', 'pagina'],
    ['uniplus.selecao.banca.etapa_sem_banca_da_segunda_instancia', 'pagina'],
    ['uniplus.selecao.banca.fase_com_banca_da_segunda_instancia_sem_recurso_para_julgar', 'pagina'],
    ['uniplus.selecao.banca.fase_com_mais_de_uma_banca_da_segunda_instancia', 'pagina'],
    ['uniplus.selecao.banca.fase_sem_banca_da_segunda_instancia', 'pagina'],
    ['uniplus.selecao.banca.forma_de_atribuicao_invalida', 'composicao'],
    ['uniplus.selecao.banca.id_duplicado', 'pagina'],
    ['uniplus.selecao.banca.integrantes_abaixo_do_minimo', 'composicao'],
    ['uniplus.selecao.banca.integrantes_invalidos', 'composicao'],
    ['uniplus.selecao.banca.modo_de_deliberacao_invalido', 'pagina'],
    ['uniplus.selecao.banca.quorum_fora_do_intervalo', 'pagina'],
    ['uniplus.selecao.banca.quorum_incoerente', 'pagina'],
    ['uniplus.selecao.banca.regra_de_deliberacao_obrigatoria', 'pagina'],
    ['uniplus.selecao.banca.sem_unanimidade_nao_se_aplica', 'pagina'],
    ['uniplus.selecao.banca.sem_unanimidade_obrigatoria', 'pagina'],
    ['uniplus.selecao.banca.suplentes_invalidos', 'composicao'],
    ['uniplus.selecao.banca.tipo_exige_mais_de_uma_banca', 'pagina'],
    ['uniplus.selecao.banca.tipo_nao_admite_instancia_superior', 'pagina'],
    ['uniplus.selecao.banca.votacao_do_recurso_incompleta', 'pagina'],
  ])('encaminha %s', (codigo, destino) => {
    expect(destinoDaRecusaDaBanca(codigo)).toBe(destino);
  });
});
