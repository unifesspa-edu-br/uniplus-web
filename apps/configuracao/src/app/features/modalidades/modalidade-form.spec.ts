import { describe, expect, it } from 'vitest';
import {
  comandoDeAtualizacao,
  controleDoCampoDoServidor,
  criarFormularioDeModalidade,
} from './modalidade-form';

describe('formulário da modalidade', () => {
  it('mapeia os campos recusados pelo servidor aos controles conhecidos', () => {
    expect(['Nome', 'Descricao', 'BaseLegal', 'Outro'].map(controleDoCampoDoServidor)).toEqual([
      'nome',
      'descricao',
      'baseLegal',
      null,
    ]);
  });
  it('exige nome que não seja composto apenas por espaços', () => {
    const nome = criarFormularioDeModalidade().controls.nome;
    nome.setValue('   ');
    expect(nome.invalid).toBe(true);
  });

  it.each([
    ['nome', 200],
    ['descricao', 300],
    ['baseLegal', 500],
  ] as const)('limita o campo %s a %i caracteres', (campo, limite) => {
    const controle = criarFormularioDeModalidade().controls[campo];
    controle.setValue('a'.repeat(limite));
    expect(controle.valid).toBe(true);
    controle.setValue('a'.repeat(limite + 1));
    expect(controle.hasError('maxlength')).toBe(true);
  });

  it('envia somente os três campos com nome aparado e textos vazios nulos', () => {
    expect(
      comandoDeAtualizacao('identificador', { nome: ' Nome ', descricao: ' ', baseLegal: '' }),
    ).toEqual({ id: 'identificador', nome: 'Nome', descricao: null, baseLegal: null });
  });
});
