import { describe, expect, it } from 'vitest';
import { destinoDaRecusaDaBanca } from './destino-da-recusa-da-banca';

describe('destinos das recusas das bancas', () => {
  it.each([
    ['uniplus.selecao.banca.papel_incompativel_com_a_conferencia', 'tipo'],
    ['uniplus.selecao.banca.faixa_de_integrantes_invalida', 'composicao'],
    ['uniplus.selecao.banca.forma_da_sessao_incoerente', 'forma'],
    ['uniplus.selecao.banca.modalidade_do_item_fora_da_competencia', 'item'],
  ])('encaminha %s', (codigo, destino) => {
    expect(destinoDaRecusaDaBanca(codigo)).toBe(destino);
  });
});
