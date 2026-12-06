import { describe, expect, it } from 'vitest';
import { podeAtivar, podeRetirarArquivo, estaAtivo } from './regras-do-modelo-de-documento';
import { ARQUIVO, MODELO, MODELO_COM_ARQUIVO, MODELO_ATIVO } from './modelos-documento.testing';

describe('regras do modelo de documento', () => {
  it('exige ao menos um arquivo confirmado para ativar', () => {
    expect(podeAtivar(MODELO)).toBe(false);
    expect(podeAtivar(MODELO_COM_ARQUIVO)).toBe(true);
  });
  it('bloqueia o tipo e a retirada do último arquivo ativo', () => {
    const ativo = MODELO_ATIVO;
    expect(estaAtivo(ativo)).toBe(true);
    expect(podeRetirarArquivo(ativo)).toBe(false);
    expect(podeRetirarArquivo({ ...ativo, arquivos: [ARQUIVO, { ...ARQUIVO, id: '2' }] })).toBe(
      true,
    );
    expect(podeRetirarArquivo(MODELO)).toBe(true);
  });
});
