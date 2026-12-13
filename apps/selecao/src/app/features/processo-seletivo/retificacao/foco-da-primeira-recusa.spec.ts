import { describe, expect, it } from 'vitest';
import { focarPrimeiraRecusa } from './foco-da-primeira-recusa';

describe('foco da primeira recusa', () => {
  it('escolhe a primeira na ordem recebida, mesmo quando a tela tem outra ordem', () => {
    const raiz = document.createElement('div');
    raiz.innerHTML =
      '<button data-ordem-da-recusa="2">Terceira</button><button data-ordem-da-recusa="0">Primeira</button><button data-ordem-da-recusa="1">Segunda</button>';
    document.body.append(raiz);
    focarPrimeiraRecusa(raiz);
    expect(document.activeElement?.textContent).toBe('Primeira');
    raiz.remove();
  });
});
