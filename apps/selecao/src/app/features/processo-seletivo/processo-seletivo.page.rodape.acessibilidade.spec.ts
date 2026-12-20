import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';

describe('Rodapé do assistente: acessibilidade', () => {
  beforeEach(configurarPagina);

  it.each([
    ['livre', false],
    ['com uma ação em andamento', true],
  ])('o rodapé %s não tem violações e os botões ficam no Tab', async (_situacao, salvando) => {
    const { fixture, store } = montarPagina();
    store.goTo(2);
    store.salvando.set(salvando);
    fixture.detectChanges();
    const rodape = (fixture.nativeElement as HTMLElement).querySelector(
      '.wiz-footer',
    ) as HTMLElement;
    document.body.append(fixture.nativeElement);

    const resultado = await axe.run(rodape, { rules: { region: { enabled: false } } });

    const botoes = [...rodape.querySelectorAll('button')];
    fixture.nativeElement.remove();
    expect(resultado.violations).toEqual([]);
    expect(botoes.every((botao) => !botao.disabled && botao.tabIndex >= 0)).toBe(true);
  });
});
