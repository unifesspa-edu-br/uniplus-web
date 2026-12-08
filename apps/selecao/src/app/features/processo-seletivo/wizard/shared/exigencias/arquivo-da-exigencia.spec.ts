import { describe, expect, it } from 'vitest';

import { limitesDoArquivo } from './arquivo-da-exigencia';
import { exigenciaNova } from './exigencias-documentais';
import { ID_CONTRACHEQUE, comando, rascunho } from './exigencias.testing';

describe('limites herdados do catálogo', () => {
  it('preserva o tamanho do catálogo em bytes e a origem de cada limite', () => {
    const documento = exigenciaNova(ID_CONTRACHEQUE, 'HABILITACAO', {
      formatosAceitos: ['PDF'],
      tamanhoMaximoBytes: 512 * 1024,
    });
    const regras = comando(rascunho(documento));
    expect(regras[0].documento?.requisitos).toMatchObject({
      tamanhoMaximoBytes: null,
      formatosHerdados: true,
      tamanhoHerdado: true,
    });
  });

  it('mostra o tamanho grande do catálogo e envia herança sem número', () => {
    const tamanho = 2_147_483_648;
    const documento = exigenciaNova(ID_CONTRACHEQUE, 'HABILITACAO', {
      tamanhoMaximoBytes: tamanho,
    });
    expect(documento.tamanhoMaximoBytes).toBe(tamanho);
    expect(comando(rascunho(documento))[0].documento?.requisitos).toMatchObject({
      tamanhoMaximoBytes: null,
      tamanhoHerdado: true,
    });
  });

  it('pede herança mesmo quando o catálogo não declara restrições', () => {
    const documento = exigenciaNova(ID_CONTRACHEQUE, 'HABILITACAO');
    expect(comando(rascunho(documento))[0].documento?.requisitos).toMatchObject({
      formatosPermitidos: null,
      tamanhoMaximoBytes: null,
      formatosHerdados: true,
      tamanhoHerdado: true,
    });
  });

  it('solicita os dois limites herdados mesmo sem tamanho no catálogo', () => {
    const documento = exigenciaNova(ID_CONTRACHEQUE, 'HABILITACAO', { formatosAceitos: ['PDF'] });
    const regras = comando(rascunho(documento));
    expect(regras[0].documento?.requisitos).toMatchObject({
      tamanhoMaximoBytes: null,
      formatosHerdados: true,
      tamanhoHerdado: true,
    });
  });
});

describe('formatos herdados', () => {
  it('preserva os códigos do catálogo', () => {
    expect(
      limitesDoArquivo({ formatosAceitos: ['PDF', 'JPEG', 'PNG'] }).formatosPermitidos,
    ).toEqual({
      tipo: 'lista',
      itens: ['PDF', 'JPEG', 'PNG'].map((formato) => ({ formato, tamanhoMaximoBytes: null })),
    });
  });

  it('preserva formatos de documento fora dos formatos de envio', () => {
    expect(limitesDoArquivo({ formatosAceitos: ['DOCX'] }).formatosPermitidos).toEqual({
      tipo: 'lista',
      itens: [{ formato: 'DOCX', tamanhoMaximoBytes: null }],
    });
  });

  it('cadastro sem restrição não declara formato nenhum', () => {
    expect(limitesDoArquivo({ formatosAceitos: null }).formatosPermitidos).toEqual({
      tipo: 'qualquer',
    });
  });
});
