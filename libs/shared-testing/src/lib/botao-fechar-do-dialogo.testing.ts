import { expect } from 'vitest';

export function esperarFecharIndisponivel(raiz: ParentNode): void {
  const botoes = raiz.querySelectorAll<HTMLButtonElement>('button[aria-label="Fechar"]');
  expect(botoes.length, 'Deve haver exatamente um botão de fechar').toBe(1);
  const botao = botoes[0];
  expect(botao.getAttribute('aria-disabled'), 'O botão deve informar que está indisponível').toBe(
    'true',
  );
  expect(botao.disabled, 'O botão deve permanecer habilitado no navegador').toBe(false);
}
