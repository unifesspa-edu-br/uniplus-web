import { describe, expect, it } from 'vitest';
import {
  CURSO_EM_BRANCO,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeCurso,
  valoresDoCurso,
} from './curso-form';

const curso = {
  id: 'c1',
  codigo: 'ENG_CIV',
  nome: 'Engenharia Civil',
  grau: 'Bacharelado',
  nivelEnsino: 'Graduação',
  grupoAreaEnem: { codigo: ' TECNOLOGICA ', rotulo: 'Tecnológica' },
  criadoEm: '',
};

describe('formulário de curso', () => {
  it('exige código, nome, grau e nível, e respeita o tamanho máximo de cada um', () => {
    const form = criarFormularioDeCurso();
    expect(form.invalid).toBe(true);
    form.setValue({ ...CURSO_EM_BRANCO, codigo: 'A', nome: 'B', grau: 'C', nivelEnsino: 'D' });
    expect(form.valid).toBe(true);

    form.controls.codigo.setValue('x'.repeat(61));
    form.controls.nome.setValue('x'.repeat(201));
    expect(form.controls.codigo.hasError('maxlength')).toBe(true);
    expect(form.controls.nome.hasError('maxlength')).toBe(true);
  });

  it.each(['curso', ' CURSO', 'CURSO_', 'CURSO__A'])(
    'recusa código fora do formato: %s',
    (codigo) => {
      const controle = criarFormularioDeCurso().controls.codigo;
      controle.setValue(codigo);
      expect(controle.hasError('pattern')).toBe(true);
    },
  );

  it('aceita código de até 60 caracteres e o envia sem alterar', () => {
    const codigo = 'A'.repeat(60);
    const form = criarFormularioDeCurso();
    form.controls.codigo.setValue(codigo);
    expect(form.controls.codigo.valid).toBe(true);
    expect(comandoDeCriacao(form.getRawValue()).codigo).toBe(codigo);
  });

  it('o grupo do ENEM é opcional e o valor do curso o traz como a API devolveu', () => {
    expect(criarFormularioDeCurso().controls.grupoAreaEnem.valid).toBe(true);
    expect(valoresDoCurso(curso).grupoAreaEnem).toBe(' TECNOLOGICA ');
    expect(valoresDoCurso({ ...curso, grupoAreaEnem: null }).grupoAreaEnem).toBe('');
  });

  it('o comando deixa de fora o grupo em branco e leva o id na atualização', () => {
    const valores = { ...valoresDoCurso(curso), grupoAreaEnem: '  ' };
    expect(comandoDeCriacao(valores)).not.toHaveProperty('grupoAreaEnem');
    expect(comandoDeAtualizacao('c1', valores)).not.toHaveProperty('grupoAreaEnem');
    expect(comandoDeAtualizacao('c1', valores)).toMatchObject({ id: 'c1', codigo: 'ENG_CIV' });
  });

  it('o comando leva o grupo do contrato e recusa montar com código que o contrato não conhece', () => {
    const valores = { ...valoresDoCurso(curso), grupoAreaEnem: 'TECNOLOGICA' };
    expect(comandoDeCriacao(valores).grupoAreaEnem).toBe('TECNOLOGICA');
    expect(comandoDeAtualizacao('c1', valores).grupoAreaEnem).toBe('TECNOLOGICA');
    expect(() => comandoDeCriacao({ ...valores, grupoAreaEnem: 'OUTRO' })).toThrow(
      'O valor informado para o grupo de área do Enem é inválido.',
    );
  });

  it('o campo recusado pelo servidor vira o controle do formulário, e o desconhecido, nulo', () => {
    expect(controleDoCampoDoServidor('NivelEnsino')).toBe('nivelEnsino');
    expect(controleDoCampoDoServidor('GrupoAreaEnem')).toBe('grupoAreaEnem');
    expect(controleDoCampoDoServidor('Outro')).toBeNull();
  });
});
