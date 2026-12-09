import { describe, expect, it } from 'vitest';
import { rotuloDosFormatos, validarArquivo, type RegrasDoArquivo } from './validacao-de-arquivo';

describe('validação de formato de arquivo', () => {
  const regras: RegrasDoArquivo = {
    tamanhoMaximoMb: 10,
    extensoesAceitas: '.pdf,.docx,.xlsx,.odt,.ods',
    tiposMimeAceitos: [],
    soPelaExtensao: true,
  };
  const arquivo = new File(['conteúdo'], 'arquivo.png');

  it('informa todos os formatos aceitos e a opção de conversão', () => {
    expect(validarArquivo(arquivo, regras)).toEqual({
      ok: false,
      reason:
        'Este arquivo não está em um formato aceito. Envie um arquivo em PDF, DOCX, XLSX, ODT ou ODS, ou converta o arquivo atual para um desses formatos.',
    });
  });

  it('informa o único formato aceito', () => {
    expect(validarArquivo(arquivo, { ...regras, extensoesAceitas: '.pdf' })).toEqual({
      ok: false,
      reason: 'Este arquivo não está em um formato aceito. Envie um arquivo em PDF.',
    });
  });

  it('não lista formatos quando a lista está vazia', () => {
    expect(validarArquivo(arquivo, { ...regras, extensoesAceitas: '' })).toEqual({
      ok: false,
      reason: 'Este arquivo não está em um formato aceito.',
    });
  });

  it('aceita extensão sem diferenciar maiúsculas e ignora entradas vazias', () => {
    const extensoesAceitas = ' , .PdF, ';
    expect(
      validarArquivo(new File(['conteúdo'], 'arquivo.PDF'), {
        ...regras,
        extensoesAceitas,
      }),
    ).toEqual({ ok: true });
  });

  it('aceita um arquivo no formato permitido sem mensagem', () => {
    expect(validarArquivo(new File(['conteúdo'], 'arquivo.pdf'), regras)).toEqual({ ok: true });
  });
});

describe('rótulo dos formatos', () => {
  it('formata vários formatos e ignora espaços e entradas vazias', () => {
    expect(rotuloDosFormatos(' .pdf, , .Docx, xlsx, ')).toBe('PDF, DOCX ou XLSX');
  });

  it('formata um único formato', () => {
    expect(rotuloDosFormatos(' .pdf ')).toBe('PDF');
  });

  it('retorna texto vazio quando não há formatos', () => {
    expect(rotuloDosFormatos(' , , ')).toBe('');
  });
});
