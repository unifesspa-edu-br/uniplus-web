import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

import { CadastroNaTela } from './cadastro.testing';

describe('cadastro aberto: acessibilidade', () => {
  let tela: CadastroNaTela;

  afterEach(() => tela.desmontar());

  it('a leitura não tem violação de estrutura nem de nomes', async () => {
    tela = await new CadastroNaTela().abrir();

    // O jsdom não desenha: o contraste se confere nas folhas de estilo do shared-ui.
    const resultado = await axe.run(tela.elemento, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });
});
