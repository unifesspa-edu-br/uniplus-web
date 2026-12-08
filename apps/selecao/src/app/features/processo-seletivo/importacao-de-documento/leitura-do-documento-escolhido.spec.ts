import { describe, expect, it } from 'vitest';
import { lerDocumentoEscolhido } from './leitura-do-documento-escolhido';

describe('leitura do documento escolhido', () => {
  it('retira o BOM e preserva o texto restante', async () => {
    const texto = '{ "numero": 1.50, "numero": 9007199254740993 }';
    const arquivo = new File(['\ufeff' + texto], 'documento.json');
    expect(await lerDocumentoEscolhido(arquivo)).toEqual({ ok: true, texto });
  });

  it('recusa bytes que não são UTF-8', async () => {
    const arquivo = new File([new Uint8Array([0xff])], 'documento.json');
    expect(await lerDocumentoEscolhido(arquivo)).toEqual({
      ok: false,
      mensagem: 'O arquivo não está gravado em UTF-8. Nada foi enviado.',
    });
  });

  it('recusa JSON cortado ao meio', async () => {
    const arquivo = new File(['{"processo":'], 'documento.json');
    expect(await lerDocumentoEscolhido(arquivo)).toEqual({
      ok: false,
      mensagem: 'O arquivo não é um documento JSON válido. Nada foi enviado.',
    });
  });
});
