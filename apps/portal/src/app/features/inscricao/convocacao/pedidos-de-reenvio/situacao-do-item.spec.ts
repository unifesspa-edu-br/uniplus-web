import { describe, expect, it } from 'vitest';
import { SituacaoDoItemDoPedidoCodigo as Codigo } from '@uniplus/shared-data/selecao';

import { fraseDaSituacao } from './situacao-do-item';
import { FIM_POR_EXTENSO as FIM, itemEm } from './pedidos-de-reenvio.testing';

describe('fraseDaSituacao', () => {
  it.each([
    ['aberto', Codigo.ABERTO, `Corrija no formulário e envie o formulário de novo até ${FIM}.`],
    [
      'alterado pelo formulário',
      Codigo.ALTERADO_NO_FORMULARIO,
      `Você já mudou este item e enviou o formulário depois do pedido. Se ainda precisar corrigir, envie de novo até ${FIM}.`,
    ],
    [
      'com o prazo encerrado',
      Codigo.PRAZO_ENCERRADO,
      `O prazo terminou em ${FIM}. Vale o que você enviou antes.`,
    ],
    [
      'substituído por outro pedido',
      Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO,
      'Um pedido mais novo substituiu este item. Veja o pedido mais recente.',
    ],
  ])('diz a situação do item %s', (_, codigo, frase) => {
    expect(fraseDaSituacao(itemEm(codigo), FIM)).toBe(frase);
  });

  it.each([
    [Codigo.ABERTO, 'Corrija no formulário e envie o formulário de novo até o fim do prazo.'],
    [Codigo.PRAZO_ENCERRADO, 'O prazo terminou. Vale o que você enviou antes.'],
  ])('sem o fim do prazo, o item %s não inventa a data', (codigo, frase) => {
    expect(fraseDaSituacao(itemEm(codigo), null)).toBe(frase);
  });

  it.each([
    [Codigo.ABERTO, 'Este item ainda precisa de correção.'],
    [
      Codigo.ALTERADO_NO_FORMULARIO,
      'Você já mudou este item e enviou o formulário depois do pedido.',
    ],
    [Codigo.PRAZO_ENCERRADO, `O prazo terminou em ${FIM}. Vale o que você enviou antes.`],
  ])('com o envio impedido, o item %s não manda enviar', (codigo, frase) => {
    expect(fraseDaSituacao(itemEm(codigo), FIM, true)).toBe(frase);
  });

  it.each(['SITUACAO_NOVA', 'constructor'])(
    'a situação desconhecida %s aparece com o rótulo da API',
    (codigo) => {
      expect(fraseDaSituacao(itemEm(codigo as Codigo), FIM)).toBe('Rótulo da API');
    },
  );
});
