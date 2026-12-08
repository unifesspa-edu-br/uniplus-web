import { describe, expect, it } from 'vitest';
import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';

import { documentosPorCategoria } from './documentos-por-categoria';

describe('documentos por categoria do cadastro', () => {
  function docsDe(tipo: Record<string, unknown>) {
    const tipos = [
      { id: 'd1', codigo: 'D1', nome: 'Doc', categoria: 'X', ...tipo },
    ] as unknown as readonly TipoDocumentoDto[];
    return documentosPorCategoria(tipos, [])[0].docs[0];
  }

  it('apresenta a lista de códigos recebida do catálogo', () => {
    const doc = docsDe({ formatosAceitos: ['PDF', 'DOCX'], tamanhoMaximoBytes: 524288 });
    expect(doc.formatos).toBe('Formatos aceitos: PDF, DOCX. Até 512 KB.');
  });

  it('usa os formatos e o tamanho em KB do catálogo', () => {
    const doc = docsDe({ formatosAceitos: ['JPEG', 'PNG'], tamanhoMaximoBytes: 524288 });
    expect(doc.formatos).toBe('Formatos aceitos: JPEG, PNG. Até 512 KB.');
  });

  it('usa os limites como orientação quando a descrição está vazia', () => {
    const doc = docsDe({
      descricao: '   ',
      formatosAceitos: ['PDF'],
      tamanhoMaximoBytes: 2621440,
    });
    expect(doc.descricao).toBeNull();
    expect(doc.orientacao).toBe('Formatos aceitos: PDF. Até 2,5 MB.');
  });

  it('formata bytes com vírgula e omite partes ausentes', () => {
    expect(docsDe({ formatosAceitos: ['PDF'], tamanhoMaximoBytes: 2621440 }).formatos).toBe(
      'Formatos aceitos: PDF. Até 2,5 MB.',
    );
    expect(docsDe({ formatosAceitos: null, tamanhoMaximoBytes: 2621440 }).formatos).toBe(
      'Até 2,5 MB.',
    );
    expect(docsDe({ formatosAceitos: ['PDF'], tamanhoMaximoBytes: null }).formatos).toBe(
      'Formatos aceitos: PDF.',
    );
    expect(docsDe({ formatosAceitos: null, tamanhoMaximoBytes: null }).formatos).toBeNull();
  });

  it('preserva a descrição do catálogo como orientação quando existe', () => {
    const doc = docsDe({
      descricao: ' Documento principal ',
      formatosAceitos: ['PDF'],
      tamanhoMaximoBytes: 10485760,
    });
    expect(doc.orientacao).toBe('Documento principal');
  });

  it('não tem orientação quando descrição e limites estão ausentes', () => {
    const doc = docsDe({ descricao: ' ', formatosAceitos: null, tamanhoMaximoBytes: null });
    expect(doc.orientacao).toBeNull();
  });
});
