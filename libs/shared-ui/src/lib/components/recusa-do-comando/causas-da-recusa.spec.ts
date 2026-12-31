import { describe, expect, it } from 'vitest';
import { MENSAGEM_SEM_RESPOSTA, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  TEXTO_PADRAO_DA_RESPOSTA_INCERTA,
  ehRecusaDoCampo,
  erroDoCampo,
  mensagensDasRecusas,
  recusaVista,
} from './causas-da-recusa';

const tabela = { prefixos: ['a.', 'b.'], textos: { x: 'Orientação', y: 'Outra' } };
function problema(parcial: Partial<ProblemDetails> = {}): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Título',
    status: 422,
    code: 'a.x',
    traceId: '',
    ...parcial,
  };
}

describe('causas da recusa', () => {
  it('reconhece vários prefixos', () => {
    expect(mensagensDasRecusas(problema({ code: 'b.y' }), tabela)).toEqual(['Outra']);
  });
  it('usa a mensagem da API sem prefixo conhecido', () => {
    expect(mensagensDasRecusas(problema({ code: 'c.x', detail: 'Mensagem' }), tabela)).toEqual([
      'Mensagem',
    ]);
  });
  it('mostra mensagem de falha do cliente', () => {
    expect(mensagensDasRecusas(problema({ status: 0 }), tabela)).toEqual([MENSAGEM_SEM_RESPOSTA]);
  });
  it('mostra causas repetidas uma vez e atribui a primeira ao campo', () => {
    const errors = [
      { code: 'a.x', message: 'a' },
      { code: 'a.x', message: 'a' },
      { code: 'b.y', message: 'b' },
    ];
    const p = problema({ errors });
    const vista = recusaVista({ problema: p, incerta: false }, { x: 'campo', y: 'campo' }, tabela);
    expect(mensagensDasRecusas(p, tabela)).toEqual(['Orientação', 'Outra']);
    expect(vista.gerais).toHaveLength(2);
    expect(vista.campos['campo']).toBe('Orientação');
    expect(erroDoCampo(vista, 'campo', 'Preenchimento')).toBe('Orientação');
  });
  it('libera o campo só quando todas as causas apontam para ele', () => {
    const campoDoCodigo = { x: 'campo', y: 'outro' };
    const soDele = problema({ errors: [{ code: 'a.x', message: 'a' }] });
    expect(
      ehRecusaDoCampo({ problema: soDele, incerta: false }, campoDoCodigo, tabela, ['campo']),
    ).toBe(true);
    const mista = problema({
      errors: [
        { code: 'a.x', message: 'a' },
        { code: 'b.y', message: 'b' },
      ],
    });
    expect(
      ehRecusaDoCampo({ problema: mista, incerta: false }, campoDoCodigo, tabela, ['campo']),
    ).toBe(false);
  });
  it('libera quando cada causa aponta para um dos campos que a tela corrige', () => {
    const errors = [
      { code: 'a.x', message: 'a' },
      { code: 'b.y', message: 'b' },
    ];
    const recusa = { problema: problema({ errors }), incerta: false };
    const campoDoCodigo = { x: 'campo', y: 'outro' };
    expect(ehRecusaDoCampo(recusa, campoDoCodigo, tabela, ['campo', 'outro'])).toBe(true);
    expect(ehRecusaDoCampo(recusa, campoDoCodigo, tabela, [])).toBe(false);
  });
  it('não libera sem recusa, com resposta incerta ou código sem campo', () => {
    expect(ehRecusaDoCampo(null, { x: 'campo' }, tabela, ['campo'])).toBe(false);
    expect(
      ehRecusaDoCampo({ problema: problema(), incerta: true }, { x: 'campo' }, tabela, ['campo']),
    ).toBe(false);
    expect(
      ehRecusaDoCampo(
        { problema: problema({ code: 'c.z' }), incerta: false },
        { x: 'campo' },
        tabela,
        ['campo'],
      ),
    ).toBe(false);
  });
  it('no resultado incerto, orienta a tentar de novo sem mandar atualizar a página', () => {
    expect(TEXTO_PADRAO_DA_RESPOSTA_INCERTA).toBe(
      'Não sabemos se a operação foi feita. Você pode tentar de novo: o sistema não repete o que já tiver sido feito.',
    );
  });
});
