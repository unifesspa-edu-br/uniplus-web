import { describe, expect, it } from 'vitest';
import { FormatoDoTipoDeDocumentoCodigo } from '@uniplus/shared-data/configuracao';
import { desserializarFormatosAceitos, serializarFormatosAceitos } from './tipo-documento-form';

describe('formatos do contrato', () => {
  it('preserva os códigos ao carregar e salvar o cadastro', () => {
    const codigos = [FormatoDoTipoDeDocumentoCodigo.PDF, FormatoDoTipoDeDocumentoCodigo.DOCX];
    expect(serializarFormatosAceitos(desserializarFormatosAceitos(codigos))).toEqual(codigos);
  });
});
