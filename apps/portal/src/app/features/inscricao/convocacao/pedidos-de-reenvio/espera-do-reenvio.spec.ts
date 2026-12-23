import { describe, expect, it } from 'vitest';

import { type AndamentoNoFormulario, esperaDoReenvio } from './espera-do-reenvio';

const LIVRE: AndamentoNoFormulario = {
  pedidoId: 'pedido-1',
  emCurso: null,
  semConfirmacao: null,
  comArquivo: false,
  desatualizado: false,
  comFalha: false,
};
const TUDO_OCUPADO = { comArquivo: true, desatualizado: true, comFalha: true };

describe('esperaDoReenvio', () => {
  it.each<[string, Partial<AndamentoNoFormulario>, string | null]>([
    ['nada em andamento', {}, null],
    ['o próprio reenvio em curso', { emCurso: 'pedido-1' }, 'Reenviando os itens. Aguarde.'],
    [
      'o reenvio de outro pedido em curso',
      { ...TUDO_OCUPADO, emCurso: 'pedido-2' },
      'Aguarde o fim do reenvio do outro pedido.',
    ],
    ['o próprio reenvio sem confirmação', { ...TUDO_OCUPADO, semConfirmacao: 'pedido-1' }, null],
    [
      'o reenvio de outro pedido sem confirmação',
      { semConfirmacao: 'pedido-2' },
      'Antes de reenviar este pedido, tente de novo o outro, que ficou sem confirmação.',
    ],
    [
      'um arquivo em andamento',
      { ...TUDO_OCUPADO },
      'Aguarde o arquivo terminar de ser enviado ou removido para reenviar.',
    ],
    [
      'o formulário por reler',
      { desatualizado: true },
      'Aguarde a atualização do formulário para reenviar.',
    ],
    [
      'a releitura necessária que falhou',
      { desatualizado: true, comFalha: true },
      'Para reenviar, use antes «Tentar novamente».',
    ],
    ['a falha de uma releitura que não era necessária', { comFalha: true }, null],
  ])('com %s', (_, andamento, esperado) => {
    expect(esperaDoReenvio({ ...LIVRE, ...andamento })).toBe(esperado);
  });
});
