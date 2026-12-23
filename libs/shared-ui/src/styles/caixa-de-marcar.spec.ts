import { resolve } from 'node:path';
import { declaracoesDaRegra, lerFolhaDeEstilo } from '@uniplus/shared-testing';

describe('caixa de marcar e botão de rádio no contraste forçado', () => {
  const componentes = lerFolhaDeEstilo(resolve(__dirname, 'components.css'));

  it.each([
    '.checkbox input:focus-visible ~ .checkbox__box',
    '.radio input:focus-visible ~ .radio__dot',
  ])('o foco de %s tem contorno, que a sombra sozinha não dá', (seletor) => {
    expect(declaracoesDaRegra(componentes, seletor).get('outline')).toBe('2px solid transparent');
  });

  it('o traço da marcação parcial é borda, que o contraste forçado conserva', () => {
    const traco = declaracoesDaRegra(
      componentes,
      '.checkbox input:indeterminate ~ .checkbox__box::after',
    );

    expect(traco.get('border-top')).toBe('2px solid var(--color-neutral-0)');
    expect(traco.has('background')).toBe(false);
  });

  it('a marca do botão de rádio é borda, que o contraste forçado conserva', () => {
    const marca = declaracoesDaRegra(componentes, '.radio input:checked ~ .radio__dot::after');

    expect(marca.get('border')).toBe('5px solid var(--color-primary)');
    expect(marca.has('background')).toBe(false);
  });
});
