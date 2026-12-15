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
  ])('encaminha %s', (codigo, destino) => {
    expect(destinoDaRecusaDaBanca(codigo)).toBe(destino);
  });
});
