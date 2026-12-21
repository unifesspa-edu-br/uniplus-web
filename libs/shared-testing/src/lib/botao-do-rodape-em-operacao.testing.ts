import { expect } from 'vitest';

export function esperarBotaoDoRodapeEmOperacao(botao: HTMLElement): void {
  expect(botao.getAttribute('aria-disabled'), 'O botão deve informar que está indisponível').toBe(
    'true',
  );
  expect(botao.hasAttribute('disabled'), 'O botão deve permanecer habilitado no navegador').toBe(
    false,
  );
  expect(
    botao.getAttribute('aria-describedby'),
    'O botão deve indicar a descrição da operação',
  ).toBeTruthy();
}
