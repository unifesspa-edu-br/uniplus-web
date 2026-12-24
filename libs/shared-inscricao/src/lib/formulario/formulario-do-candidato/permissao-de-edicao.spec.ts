import { describe, expect, it } from 'vitest';

import { PermissaoDeEdicao } from './permissao-de-edicao';

describe('PermissaoDeEdicao', () => {
  const pedidos = new Set(['EMAIL', 'FAMILIA.p2.RENDA']);

  it('com motivo, só o que foi pedido se edita', () => {
    const permissao = new PermissaoDeEdicao(pedidos, 'Cadastro em análise.');

    expect(permissao.motivoDaLeitura('EMAIL')).toBeNull();
    expect(permissao.motivoDaLeitura('FAMILIA.p2.RENDA')).toBeNull();
    expect(permissao.motivoDaLeitura('TELEFONE')).toBe('Cadastro em análise.');
    expect(permissao.motivoDaLeitura('FAMILIA.p1.RENDA')).toBe('Cadastro em análise.');
  });

  it('diz se algum dado do grupo foi pedido, sem confundir grupos de nome parecido', () => {
    const permissao = new PermissaoDeEdicao(pedidos, 'Cadastro em análise.');

    expect(permissao.temPedidoNoGrupo('FAMILIA')).toBe(true);
    expect(permissao.temPedidoNoGrupo('FAM')).toBe(false);
    expect(permissao.temPedidoNoGrupo('EMAIL')).toBe(false);
  });

  it('sem motivo, tudo se edita e o pedido continua destacado', () => {
    const permissao = new PermissaoDeEdicao(pedidos, null);

    expect(permissao.motivoDaLeitura('TELEFONE')).toBeNull();
    expect(permissao.foiPedido('EMAIL')).toBe(true);
    expect(permissao.foiPedido('TELEFONE')).toBe(false);
  });
});
