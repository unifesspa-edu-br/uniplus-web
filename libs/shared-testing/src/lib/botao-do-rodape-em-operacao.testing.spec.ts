import { describe, expect, it } from 'vitest';
import { esperarBotaoDoRodapeEmOperacao } from './botao-do-rodape-em-operacao.testing';

describe('esperarBotaoDoRodapeEmOperacao', () => {
  const criarBotao = (): HTMLElement => {
    const botao = document.createElement('button');
    botao.setAttribute('aria-disabled', 'true');
    botao.setAttribute('aria-describedby', 'operacao');
    return botao;
  };

  it('aceita o botão indisponível, focável e com descrição', () => {
    expect(() => esperarBotaoDoRodapeEmOperacao(criarBotao())).not.toThrow();
  });
  it('recusa botão sem aria-disabled', () => {
    const botao = criarBotao();
    botao.removeAttribute('aria-disabled');
    expect(() => esperarBotaoDoRodapeEmOperacao(botao)).toThrow();
  });
  it('recusa aria-disabled falso', () => {
    const botao = criarBotao();
    botao.setAttribute('aria-disabled', 'false');
    expect(() => esperarBotaoDoRodapeEmOperacao(botao)).toThrow();
  });
  it('recusa disabled nativo', () => {
    const botao = criarBotao();
    botao.setAttribute('disabled', '');
    expect(() => esperarBotaoDoRodapeEmOperacao(botao)).toThrow();
  });
  it('recusa aria-describedby ausente', () => {
    const botao = criarBotao();
    botao.removeAttribute('aria-describedby');
    expect(() => esperarBotaoDoRodapeEmOperacao(botao)).toThrow();
  });
  it('recusa aria-describedby vazio', () => {
    const botao = criarBotao();
    botao.setAttribute('aria-describedby', '');
    expect(() => esperarBotaoDoRodapeEmOperacao(botao)).toThrow();
  });
});
