import { resolve } from 'node:path';
import { declaracoesDaRegra, lerFolhaDeEstilo, valoresNosTemas } from '@uniplus/shared-testing';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

import { razaoDeContraste } from '../../../styles/testing/contraste.testing';
import { CampoNaTela } from './campo-de-etiquetas.testing';

const ESTILOS = resolve(__dirname, '../../../styles');

describe('campo de etiquetas: acessibilidade', () => {
  let tela: CampoNaTela | undefined;

  afterEach(() => tela?.desmontar());

  async function violacoes(elemento: HTMLElement): Promise<unknown[]> {
    // O jsdom não desenha: o contraste é conferido na folha de estilo, abaixo.
    const resultado = await axe.run(elemento, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    return resultado.violations;
  }

  it.each([
    ['vazio', ''],
    ['com etiquetas', 'casa;rio'],
    ['com etiquetas e recusa', 'casa;paralelepípedo'],
  ])('não tem violações %s', async (_nome, colado) => {
    tela = new CampoNaTela();
    tela.escrever(colado, 'insertFromPaste');

    expect(await violacoes(tela.elemento)).toEqual([]);
  });

  it('o campo e os botões de retirar são controles nativos, na ordem do Tab', () => {
    tela = new CampoNaTela();
    tela.escrever('casa;rio', 'insertFromPaste');
    const controles = [...tela.um('ui-campo-de-etiquetas').querySelectorAll('input, button')];

    expect(controles.map((controle) => (controle as HTMLElement).tabIndex)).toEqual([0, 0, 0]);
  });
});

describe('campo de etiquetas: folha de estilo', () => {
  const componentes = lerFolhaDeEstilo(resolve(ESTILOS, 'components.css'));
  const tokens = lerFolhaDeEstilo(resolve(ESTILOS, 'tokens.css'));

  it('as etiquetas quebram de linha e o texto comprido não gera rolagem lateral', () => {
    const lista = declaracoesDaRegra(componentes, '.campo-de-etiquetas__lista');
    const item = declaracoesDaRegra(componentes, '.campo-de-etiquetas__item');
    const texto = declaracoesDaRegra(componentes, '.campo-de-etiquetas__texto');

    expect(lista.get('flex-wrap')).toBe('wrap');
    expect(item.get('max-width')).toBe('100%');
    expect(item.get('min-width')).toBe('0');
    expect(texto.get('overflow-wrap')).toBe('anywhere');
  });

  it.each(['--text-primary', '--text-on-primary-tint'])(
    'a etiqueta tem contraste de ao menos 4,5:1 com %s nos temas claro e escuro',
    (cor) => {
      const frente = valoresNosTemas(tokens, `var(${cor})`);
      const fundo = valoresNosTemas(tokens, 'var(--surface-subtle)');

      for (const tema of [0, 1] as const) {
        expect(razaoDeContraste(frente[tema], fundo[tema])).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
