import { describe, expect, it } from 'vitest';
import { ehFalhaDeDownloadDeTela } from './reconhecer-falha-de-download';

describe('ehFalhaDeDownloadDeTela', () => {
  it.each([
    ['Chromium', 'Failed to fetch dynamically imported module'],
    [
      'Chromium com o endereço',
      'Failed to fetch dynamically imported module: https://uniplus.example/portal/chunk.js',
    ],
    ['Firefox', 'error loading dynamically imported module'],
    [
      'Firefox com o endereço',
      'error loading dynamically imported module: https://uniplus.example/portal/chunk.js',
    ],
    ['WebKit', 'Importing a module script failed'],
    ['WebKit com ponto', 'Importing a module script failed.'],
  ])('reconhece a mensagem do %s', (_navegador, mensagem) => {
    expect(ehFalhaDeDownloadDeTela(new TypeError(mensagem))).toBe(true);
  });

  it.each([
    ['falha de pedido à API no Chromium', new TypeError('Failed to fetch')],
    [
      'falha de pedido à API no Firefox',
      new TypeError('NetworkError when attempting to fetch resource.'),
    ],
    ['falha de pedido à API no WebKit', new TypeError('Load failed')],
    ['mensagem fora do início', new TypeError('erro: Failed to fetch dynamically imported module')],
    ['erro que não é TypeError', new Error('Failed to fetch dynamically imported module')],
    ['erro de programação no arquivo', new SyntaxError('Unexpected token <')],
    ['texto solto', 'Failed to fetch dynamically imported module'],
    ['sem erro', null],
  ])('não confunde com %s', (_caso, erro) => {
    expect(ehFalhaDeDownloadDeTela(erro)).toBe(false);
  });
});
