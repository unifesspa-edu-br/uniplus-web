import { describe, expect, it } from 'vitest';

import {
  nomeInicialDoAnexo,
  nomeNoDownload,
  recusaDoNomeDoAnexo,
  tipoDeMidiaDoAnexo,
} from './regras-dos-anexos';

describe('recusaDoNomeDoAnexo', () => {
  it('aceita o nome com ou sem a extensão do arquivo', () => {
    expect(recusaDoNomeDoAnexo('Cronograma', 'cronograma.pdf')).toBeNull();
    expect(recusaDoNomeDoAnexo('Cronograma.PDF', 'cronograma.pdf')).toBeNull();
  });

  it('exige nome, mesmo quando só sobra a extensão', () => {
    expect(recusaDoNomeDoAnexo('   ', 'a.pdf')).toBe('Informe o nome do anexo.');
    expect(recusaDoNomeDoAnexo('.pdf', 'a.pdf')).toBe('Informe o nome do anexo.');
  });

  it.each(['pasta/nome', 'a\\b', 'a<b', 'a:b', 'a"b', 'a|b', 'a?b', 'a*b', 'a;b', 'a\u0007b'])(
    'recusa o caractere que o download não aceita em %j',
    (nome) => {
      expect(recusaDoNomeDoAnexo(nome, 'a.pdf')).toContain('não pode ter');
    },
  );

  // O limite do servidor conta a extensão que ele acrescenta ao nome.
  it('conta a extensão no limite de 120 caracteres', () => {
    expect(recusaDoNomeDoAnexo('a'.repeat(116), 'a.pdf')).toBeNull();
    expect(recusaDoNomeDoAnexo('a'.repeat(117), 'a.pdf')).toContain('120 caracteres');
  });
});

describe('nomeNoDownload', () => {
  it('acrescenta a extensão uma só vez, com o nome digitado com ou sem ela', () => {
    expect(nomeNoDownload('Cronograma detalhado', 'a.pdf')).toBe('Cronograma detalhado.pdf');
    expect(nomeNoDownload('Cronograma detalhado.pdf', 'a.pdf')).toBe('Cronograma detalhado.pdf');
    expect(nomeNoDownload('  Anexo I.PDF ', 'a.pdf')).toBe('Anexo I.pdf');
  });
});

describe('formatos do anexo', () => {
  it('declara o tipo de mídia de PDF, DOCX e ODT pela extensão, sem diferenciar maiúsculas', () => {
    expect(tipoDeMidiaDoAnexo('a.PDF')).toBe('application/pdf');
    expect(tipoDeMidiaDoAnexo('a.docx')).toContain('wordprocessingml.document');
    expect(tipoDeMidiaDoAnexo('a.odt')).toBe('application/vnd.oasis.opendocument.text');
    expect(tipoDeMidiaDoAnexo('a.png')).toBeNull();
  });

  it('propõe o nome do arquivo sem a extensão', () => {
    expect(nomeInicialDoAnexo('plano.final.docx')).toBe('plano.final');
    expect(nomeInicialDoAnexo('semextensao')).toBe('semextensao');
  });
});
