import { resolve } from 'node:path';
import { declaracoesDaRegra, lerFolhaDeEstilo } from '@uniplus/shared-testing';

describe('aviso do toast em tela baixa', () => {
  const folha = lerFolhaDeEstilo(resolve(__dirname, 'components.css'));
  const cartao = declaracoesDaRegra(folha, '.toast');

  it('limita a altura do cartão à área visível, descontado o respiro da pilha', () => {
    expect(cartao.get('max-block-size')).toBe('calc(100dvh - 2 * var(--space-4))');
  });

  it('rola por dentro do cartão e não passa a rolagem para a página', () => {
    expect(cartao.get('overflow-y')).toBe('auto');
    expect(cartao.get('overscroll-behavior')).toBe('contain');
  });
});

describe('pilha de avisos em tela baixa', () => {
  const folha = lerFolhaDeEstilo(resolve(__dirname, 'components.css'));
  const pilha = declaracoesDaRegra(folha, '.toast-stack');

  it('ocupa no máximo a área visível', () => {
    expect(pilha.get('max-block-size')).toBe('100dvh');
  });

  it('deixa a lista recolhida e a região do aviso encolherem', () => {
    for (const seletor of ['.toast-stack > .toast-recolhidos', '.toast-stack > .toast-region']) {
      const regra = declaracoesDaRegra(folha, seletor);
      expect(regra.get('flex-shrink')).toBe('1');
      expect(regra.get('min-block-size')).toBe('0');
    }
  });

  it('deixa o cartão mais novo encolher e rolar por dentro', () => {
    const cartao = declaracoesDaRegra(folha, '.toast');
    expect(cartao.get('min-block-size')).toBe('0');
    expect(declaracoesDaRegra(folha, '.toast-region > ui-aviso').get('min-block-size')).toBe('0');
  });
});
