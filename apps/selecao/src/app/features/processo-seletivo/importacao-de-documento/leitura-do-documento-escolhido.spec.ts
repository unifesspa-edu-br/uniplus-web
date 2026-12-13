import { describe, expect, it } from 'vitest';
import { lerDocumentoEscolhido } from './leitura-do-documento-escolhido';

describe('leitura do documento escolhido', () => {
  it('retira o BOM e preserva o texto restante', async () => {
    const texto = '{ "numero": 1.50, "numero": 9007199254740993 }';
    const arquivo = new File(['\ufeff' + texto], 'documento.json');
    expect(await lerDocumentoEscolhido(arquivo)).toEqual({ ok: true, texto });
  });

  it('recusa arquivo acima de 2 MiB antes de ler', async () => {
    const arquivo = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'grande.json');
    const resultado = await lerDocumentoEscolhido(arquivo);
    expect(resultado).toEqual({
      ok: false,
      mensagem: 'O arquivo é muito grande. Escolha um arquivo de até 2 MB.',
    });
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
