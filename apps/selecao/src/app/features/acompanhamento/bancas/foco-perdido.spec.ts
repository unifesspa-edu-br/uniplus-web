import { afterEach, describe, expect, it } from 'vitest';

import { focoPerdido } from './foco-perdido';

describe('foco perdido', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it.each([
    ['o início da página', '<h1>Página</h1>', true],
    ['um botão de janela fechada', '<dialog><button autofocus>Sair</button></dialog>', true],
    ['um botão de janela aberta', '<dialog open><button autofocus>Sair</button></dialog>', false],
    ['um botão da página', '<button autofocus>Entrar</button>', false],
  ])('com o foco em %s, responde %s', (_onde, html, perdido) => {
    document.body.innerHTML = html;
    document.querySelector('button')?.focus();

    expect(focoPerdido()).toBe(perdido);
  });
});
