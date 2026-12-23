import { describe, expect, it } from 'vitest';
import { SituacaoDoItemDoPedidoCodigo as Codigo } from '@uniplus/shared-data/selecao';

import { fraseDaSituacao } from './situacao-do-item';
import { FIM_POR_EXTENSO as FIM, itemEm } from './pedidos-de-reenvio.testing';

const RECEBIDO_EM = '2027-02-03T13:22:10Z';
const RECEBIDO = '03/02/2027, 10:22, horário de Belém';
const COM_RECEBIMENTO = { recebidoEm: RECEBIDO_EM };
const COM_RECUSA = { recusadoNaVerificacaoEm: RECEBIDO_EM };

describe('fraseDaSituacao', () => {
  it.each([
    ['aberto', Codigo.ABERTO, {}, `Corrija no formulário e envie o formulário de novo até ${FIM}.`],
    [
      'aberto depois de arquivo recusado na verificação',
      Codigo.ABERTO,
      COM_RECUSA,
      `O arquivo reenviado foi recusado na verificação de segurança em ${RECEBIDO}. Envie outro até ${FIM}.`,
    ],
    [
      'alterado pelo formulário',
      Codigo.ALTERADO_NO_FORMULARIO,
      {},
      `Você já mudou este item e enviou o formulário depois do pedido. Se ainda precisar corrigir, envie de novo até ${FIM}.`,
    ],
    [
      'em verificação',
      Codigo.EM_VERIFICACAO,
      COM_RECEBIMENTO,
      `Recebido em ${RECEBIDO}. O arquivo está em verificação. Você não precisa fazer nada agora.`,
    ],
    ['reenviado', Codigo.REENVIADO, COM_RECEBIMENTO, `Reenviado em ${RECEBIDO}.`],
    [
      'com o prazo encerrado',
      Codigo.PRAZO_ENCERRADO,
      {},
      `O prazo terminou em ${FIM}. Vale o que você enviou antes.`,
    ],
    [
      'com o prazo encerrado depois de arquivo recusado',
      Codigo.PRAZO_ENCERRADO,
      COM_RECUSA,
      'O arquivo reenviado foi recusado na verificação de segurança, e o prazo já terminou. Vale o que você enviou antes.',
    ],
    [
      'substituído por outro pedido',
      Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO,
      {},
      'Um pedido mais novo substituiu este item. Veja o pedido mais recente.',
    ],
  ])('diz a situação do item %s', (_, codigo, ajustes, frase) => {
    expect(fraseDaSituacao(itemEm(codigo, ajustes), FIM)).toBe(frase);
  });

  it.each([
    [Codigo.REENVIADO, 'Reenviado.'],
    [
      Codigo.EM_VERIFICACAO,
      'Recebido. O arquivo está em verificação. Você não precisa fazer nada agora.',
    ],
  ])('sem a data do recebimento, o item %s não a inventa', (codigo, frase) => {
    expect(fraseDaSituacao(itemEm(codigo), FIM)).toBe(frase);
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
