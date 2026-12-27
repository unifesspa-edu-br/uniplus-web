import { describe, expect, it } from 'vitest';

import { MudancasPorGravar } from './mudancas-por-gravar';

const CHAVES = new Set(['a', 'b']);

function comGravado(gravado: Record<string, string> = {}): MudancasPorGravar<string> {
  const mudancas = new MudancasPorGravar<string>();
  mudancas.receberGravado(gravado, CHAVES);
  return mudancas;
}

describe('mudanças por gravar', () => {
  it('mostra o gravado com as mudanças por cima, e nulo retira', () => {
    const mudancas = comGravado({ a: 'um', b: 'dois' });

    mudancas.mudar('a', null);
    mudancas.mudar('b', 'três');

    expect(mudancas.emTela()).toEqual({ b: 'três' });
    expect(mudancas.aEnviar()).toEqual({ a: null, b: 'três' });
  });

  it('a mudança que volta ao gravado deixa de estar pendente', () => {
    const mudancas = comGravado({ a: 'um' });
    mudancas.mudar('a', 'dois');
    mudancas.mudar('a', 'um');

    expect(mudancas.pendente()).toBe(false);
  });

  it('a retirada durante o envio fica para o próximo', () => {
    const mudancas = comGravado();
    mudancas.mudar('a', 'um');
    mudancas.comecarEnvio();
    mudancas.mudar('a', null);
    expect(mudancas.situacoes()).toEqual({ a: { situacao: 'gravando' } });

    mudancas.confirmarEnvio();

    expect(mudancas.gravado()).toEqual({ a: 'um' });
    expect(mudancas.aEnviar()).toEqual({ a: null });
  });

  it('o item recusado espera, os outros seguem, e mudá-lo o libera', () => {
    const mudancas = comGravado();
    mudancas.mudar('a', 'um');
    mudancas.mudar('b', 'dois');
    mudancas.comecarEnvio();

    mudancas.recusarEnvio({ a: 'Não serve.' });
    expect(mudancas.aEnviar()).toEqual({ b: 'dois' });
    expect(mudancas.situacoes()['a']).toEqual({ situacao: 'falha', motivo: 'Não serve.' });

    mudancas.mudar('a', 'três');
    expect(mudancas.aEnviar()).toEqual({ a: 'três', b: 'dois' });
  });

  it('o motivo da recusa não passa para o valor escrito depois do envio', () => {
    const mudancas = comGravado();
    mudancas.mudar('a', 'um');
    mudancas.mudar('b', 'dois');
    mudancas.comecarEnvio();
    mudancas.mudar('a', 'três');

    mudancas.recusarEnvio({ a: 'Não serve.', b: 'Também não.' });

    expect(mudancas.situacoes()).toEqual({
      a: { situacao: 'por-gravar' },
      b: { situacao: 'falha', motivo: 'Também não.' },
    });
  });

  it('desfeita a mudança, volta ao que está gravado', () => {
    const mudancas = comGravado({ a: 'um' });
    mudancas.mudar('a', null);

    mudancas.desfazer('a');

    expect(mudancas.emTela()).toEqual({ a: 'um' });
    expect(mudancas.pendente()).toBe(false);
  });

  it('sem saber se gravou, a retirada igual ao último gravado continua pendente até a leitura', () => {
    const mudancas = comGravado();
    mudancas.mudar('a', 'um');
    mudancas.comecarEnvio();
    mudancas.mudar('a', null);

    mudancas.esperarLeitura('Sem resposta.');
    expect(mudancas.pendente()).toBe(true);

    mudancas.receberGravado({}, CHAVES);
    expect(mudancas.pendente()).toBe(false);
    expect(mudancas.temFalha()).toBe(false);
  });

  it('a mudança do item que deixou de existir não é enviada, mas continua guardada', () => {
    const mudancas = comGravado();
    mudancas.mudar('a', 'um');
    mudancas.mudar('b', 'dois');

    mudancas.receberGravado({}, new Set(['b']));
    mudancas.confirmarTudo();

    expect(mudancas.aEnviar()).toEqual({});
    expect(mudancas.emTela()).toEqual({ b: 'dois' });
    expect(mudancas.semItem()).toEqual({ a: 'um' });
    mudancas.descartar();
    expect(mudancas.semItem()).toEqual({});
  });

  it('parar tudo mantém o motivo do item que já estava recusado', () => {
    const mudancas = comGravado();
    mudancas.mudar('a', 'um');
    mudancas.comecarEnvio();
    mudancas.recusarEnvio({ a: 'Não serve.' });
    mudancas.mudar('b', 'dois');

    mudancas.esperarLeitura('Sem resposta.');

    expect(mudancas.situacoes()['a']).toEqual({ situacao: 'falha', motivo: 'Não serve.' });
    expect(mudancas.exigemAcao()).toEqual(['a']);
  });
});
