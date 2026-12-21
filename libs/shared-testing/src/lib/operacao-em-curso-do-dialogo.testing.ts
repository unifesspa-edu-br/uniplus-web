import { expect } from 'vitest';
import { esperarFecharIndisponivel } from './botao-fechar-do-dialogo.testing';

export function esperarOperacaoEmCurso(raiz: ParentNode, frase: string): void {
  const botoes = raiz.querySelectorAll<HTMLButtonElement>('button[aria-label="Fechar"]');
  expect(botoes.length, 'Deve haver exatamente um botão de fechar').toBe(1);
  const id = botoes[0].getAttribute('aria-describedby');
  expect(id, 'O botão de fechar deve indicar a descrição da operação').toBeTruthy();
  const elementos = Array.from(raiz.querySelectorAll('[id]'));
  const documento = botoes[0].ownerDocument;
  const encontrado = documento.getElementById(id ?? '');
  const descricao = elementos.includes(encontrado as Element)
    ? encontrado
    : elementos.find((elemento) => elemento.id === id);
  expect(descricao, 'A descrição da operação deve existir dentro da raiz').toBeTruthy();
  expect(descricao?.textContent, 'A descrição deve conter a frase da operação').toBe(frase);
  esperarFecharIndisponivel(raiz);
}
