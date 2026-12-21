import { confirmarNaPrimeiraCausa } from './confirmacao-da-gravacao';

it('inclui a confirmação na única causa sem aumentar a contagem', () => {
  expect(confirmarNaPrimeiraCausa('Gravado.', ['Causa recusada.'])).toEqual([
    'Gravado. Causa recusada.',
  ]);
});

it('mantém só a confirmação quando não há causas', () => {
  expect(confirmarNaPrimeiraCausa('Gravado.', [])).toEqual(['Gravado.']);
});

it('junta a confirmação à primeira causa e mantém as demais', () => {
  expect(confirmarNaPrimeiraCausa('Gravado.', ['Uma.', 'Duas.'])).toEqual([
    'Gravado. Uma.',
    'Duas.',
  ]);
});
