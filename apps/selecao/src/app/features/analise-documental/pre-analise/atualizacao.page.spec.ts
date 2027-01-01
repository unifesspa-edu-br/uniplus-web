import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TelaDaPreAnalise, URL_DO_RASCUNHO, cadastroEmPreAnalise } from './pre-analise.testing';

describe('atualização na pré-análise', () => {
  let tela: TelaDaPreAnalise;
  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaPreAnalise();
  });
  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  it('conserva o texto e usa o ETag novo para gravar', async () => {
    await tela.abrir();
    await tela.clicar('Escrever parecer preliminar');
    const texto = tela.um<HTMLTextAreaElement>('sel-parecer-preliminar textarea');
    await tela.escrever(texto, 'Confira o documento.');
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastroEmPreAnalise({ numeroInscricao: '2' }), '"2"');
    expect(texto.value).toBe('Confira o documento.');
    await tela.escolher(tela.um('sel-parecer-preliminar select'), 'm1');
    await tela.clicar('Gravar parecer preliminar');
    const pedido = tela.unicoPedido(URL_DO_RASCUNHO);
    expect(pedido.request.headers.get('If-Match')).toBe('"2"');
    await tela.gravarRascunho('v1', pedido);
  });

  it('mantém foco, ignora outro clique e anuncia a mudança', async () => {
    await tela.abrir();
    const botao = tela.botao('Atualizar cadastro');
    botao.focus();
    botao.click();
    botao.click();
    await tela.assentar();
    const pedido = tela.pedidoDoCadastro();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(botao);
    pedido.flush(cadastroEmPreAnalise({ numeroInscricao: '2' }));
    await tela.assentar();
    expect(tela.um('sel-atualizacao [role="status"]').textContent).toContain('Há mudanças.');
    expect(document.activeElement).toBe(botao);
  });

  it('mantém texto, marcação e cadastro quando a atualização falha', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.clicar('Escrever parecer preliminar');
    const texto = tela.um<HTMLTextAreaElement>('sel-parecer-preliminar textarea');
    await tela.escrever(texto, 'Confira o documento.');
    await tela.clicar('Atualizar cadastro');
    await tela.assentar();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    expect(texto.value).toBe('Confira o documento.');
    expect(tela.todos('fieldset')[0].querySelector('input')?.checked).toBe(true);
    expect(tela.texto()).toContain('Não foi possível atualizar o cadastro agora.');
    await tela.aguardarAsMarcacoes();
    const pedido = tela.unicoPedido(URL_DO_RASCUNHO);
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    await tela.gravarRascunho('v1', pedido);
  });
});
