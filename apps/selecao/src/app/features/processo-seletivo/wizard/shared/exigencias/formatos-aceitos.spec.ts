import { FormatoPermitidoCodigo } from '@uniplus/shared-data/selecao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { describe, expect, it } from 'vitest';

import type { FormatosPermitidosDaResposta } from './exigencias.testing';
import { formatosParaEnvio, lerFormatosAceitos } from './formatos-aceitos';

const resposta: FormatosPermitidosDaResposta = [
  { formato: codigoComRotulo(FormatoPermitidoCodigo.PDF, 'PDF'), tamanhoMaximoBytesMax: 10485760 },
];

describe('Formatos aceitos', () => {
  it('lê a resposta e envia o código e o limite', () => {
    const lido = lerFormatosAceitos(resposta);
    expect(lido).toEqual({
      tipo: 'lista',
      itens: [{ formato: 'PDF', tamanhoMaximoBytes: 10485760 }],
    });
    expect(formatosParaEnvio(lido)).toEqual([{ formato: 'PDF', tamanhoMaximoBytesMax: 10485760 }]);
  });

  it('aceita item em texto', () => {
    expect(lerFormatosAceitos(['PDF'])).toEqual({
      tipo: 'lista',
      itens: [{ formato: 'PDF', tamanhoMaximoBytes: null }],
    });
  });

  it('aceita qualquer formato', () => {
    expect(lerFormatosAceitos('QUALQUER')).toEqual({ tipo: 'qualquer' });
  });

  it('recusa formato sem código', () => {
    expect(() =>
      lerFormatosAceitos([{ formato: { rotulo: 'PDF' }, tamanhoMaximoBytesMax: null }]),
    ).toThrow('Formato de arquivo inválido.');
  });
});
