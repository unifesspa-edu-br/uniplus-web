import { describe, expect, it } from 'vitest';
import { esperarFecharIndisponivel } from './botao-fechar-do-dialogo.testing';

describe('esperarFecharIndisponivel', () => {
  const raiz = (conteudo: string): HTMLElement => {
    const elemento = document.createElement('div');
    elemento.innerHTML = conteudo;
    return elemento;
  };
  const botao = '<button aria-label="Fechar" aria-disabled="true"></button>';

  it('aceita o botão indisponível e focável', () => {
    expect(() => esperarFecharIndisponivel(raiz(botao))).not.toThrow();
  });
  it('recusa disabled nativo', () => {
    expect(() =>
      esperarFecharIndisponivel(raiz(botao.replace('<button', '<button disabled'))),
    ).toThrow();
  });
  it('recusa botão sem aria-disabled', () => {
    expect(() =>
      esperarFecharIndisponivel(raiz('<button aria-label="Fechar"></button>')),
    ).toThrow();
  });
  it('recusa botão ausente', () => {
    expect(() => esperarFecharIndisponivel(raiz(''))).toThrow();
  });
  it('recusa dois botões', () => {
    expect(() => esperarFecharIndisponivel(raiz(botao + botao))).toThrow();
  });
});
