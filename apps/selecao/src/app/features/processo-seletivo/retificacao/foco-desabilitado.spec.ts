import { expect, it } from 'vitest';
import { focarPrimeiraRecusa } from './foco-da-primeira-recusa';

it('não declara sucesso ao tentar focar um seletor desabilitado', () => {
  const raiz = document.createElement('div');
  raiz.innerHTML = '<select disabled data-ordem-da-recusa="0"></select>';
  document.body.append(raiz);
  expect(focarPrimeiraRecusa(raiz)).toBe(false);
  raiz.remove();
});

it('leva ao item do resumo quando o controle está desabilitado', () => {
  const raiz = document.createElement('div');
  raiz.innerHTML =
    '<select disabled data-ordem-da-recusa="0"></select>' +
    '<section id="resumo-da-falha"><ul><li>Recusa</li></ul></section>';
  document.body.append(raiz);
  expect(focarPrimeiraRecusa(raiz)).toBe(true);
  expect(document.activeElement?.textContent).toBe('Recusa');
  raiz.remove();
});
