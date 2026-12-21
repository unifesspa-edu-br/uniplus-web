import { describe, expect, it } from 'vitest';
import { esperarOperacaoEmCurso } from './operacao-em-curso-do-dialogo.testing';

describe('esperarOperacaoEmCurso', () => {
  const raiz = (conteudo: string): HTMLElement => {
    const elemento = document.createElement('dialog');
    elemento.innerHTML = conteudo;
    return elemento;
  };
  const botao =
    '<button aria-label="Fechar" aria-disabled="true" aria-describedby="operacao"></button>';
  const descricao = '<p id="operacao"> Aguarde. </p>';
  const frase = ' Aguarde. ';

  it('aceita a descrição e o botão indisponível e focável', () => {
    expect(() => esperarOperacaoEmCurso(raiz(botao + descricao), frase)).not.toThrow();
  });
  it('recusa botão sem aria-describedby', () => {
    expect(() =>
      esperarOperacaoEmCurso(
        raiz(botao.replace('aria-describedby="operacao"', '') + descricao),
        frase,
      ),
    ).toThrow();
  });
  it('recusa id sem elemento correspondente', () => {
    expect(() => esperarOperacaoEmCurso(raiz(botao), frase)).toThrow();
  });
  it('recusa texto diferente', () => {
    expect(() => esperarOperacaoEmCurso(raiz(botao + descricao), 'Aguarde.')).toThrow();
  });
  it('recusa disabled nativo', () => {
    expect(() =>
      esperarOperacaoEmCurso(raiz(botao.replace('<button', '<button disabled') + descricao), frase),
    ).toThrow();
  });
});
