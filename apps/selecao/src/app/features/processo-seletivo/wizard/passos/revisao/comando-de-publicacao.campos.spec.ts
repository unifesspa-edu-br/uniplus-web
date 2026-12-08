import { describe, expect, it } from 'vitest';
import { excessoDeComprimento, faltaDoCampoDoAto } from './comando-de-publicacao';

describe('regras dos campos do ato', () => {
  it.each(['orgao', 'serie', 'ano', 'dataDoAto', 'assinante', 'tipoAtoCodigo'] as const)(
    'exige o campo %s',
    (campo) => {
      expect(faltaDoCampoDoAto(campo, '  ')).not.toBeNull();
    },
  );

  it('exige ano numérico positivo', () => {
    expect(faltaDoCampoDoAto('ano', '0')).not.toBeNull();
    expect(faltaDoCampoDoAto('ano', '20a6')).not.toBeNull();
    expect(faltaDoCampoDoAto('ano', '2026')).toBeNull();
    expect(faltaDoCampoDoAto('orgao', 'Órgão')).toBeNull();
  });

  it.each([
    ['numero', 60],
    ['orgao', 200],
    ['serie', 100],
    ['assinante', 200],
  ] as const)('confere o limite de %s', (campo, limite) => {
    expect(excessoDeComprimento(campo, 'x'.repeat(limite))).toBeNull();
    expect(excessoDeComprimento(campo, 'x'.repeat(limite + 1))).not.toBeNull();
  });

  it('não aplica limite aos demais campos', () => {
    expect(excessoDeComprimento('tipoAtoCodigo', 'x'.repeat(1000))).toBeNull();
  });
});
