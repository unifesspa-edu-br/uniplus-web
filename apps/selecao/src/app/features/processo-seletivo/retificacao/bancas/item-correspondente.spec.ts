import { describe, expect, it } from 'vitest';
import { itemCorrespondente } from './item-correspondente';

const achar = (antes: readonly string[], depois: readonly string[], posicao: number) =>
  itemCorrespondente({ antes, depois, posicao }, (item) => item);

describe('itemCorrespondente', () => {
  it('acha o mesmo item em outra posição', () => {
    expect(achar(['a', 'b'], ['b', 'a'], 0)).toBe('b');
  });

  it('fica com o da posição quando o item de antes deu lugar a outro', () => {
    expect(achar(['a', 'b'], ['a', 'c'], 1)).toBe('b');
  });

  it('não acha correspondente para o item incluído antes de outro que continua', () => {
    expect(achar(['a'], ['novo', 'a'], 0)).toBeUndefined();
    expect(achar(['a'], ['a', 'novo'], 1)).toBeUndefined();
  });

  it('vale a posição quando a chave se repete', () => {
    expect(achar(['a', 'a'], ['b', 'a'], 0)).toBe('a');
  });
});
