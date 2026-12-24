import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ParecerNaTela, cadastroAberto } from './parecer.testing';

describe('parecer: acessibilidade', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => tela.desmontar());

  async function violacoes(): Promise<string[]> {
    // O jsdom não desenha: o contraste se confere nas folhas de estilo do shared-ui.
    const resultado = await axe.run(tela.elemento, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    return resultado.violations.map((violacao) => violacao.id);
  }

  it('o formulário com recusas não tem violação de estrutura nem de nomes', async () => {
    await tela.abrir(
      cadastroAberto({ itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível' }] }),
    );
    await tela.decidir('Comprovante de renda', 'Não aceito');
    await tela.registrar();

    expect(await violacoes()).toEqual([]);
  });

  it('cada campo com erro fica ligado ao texto do erro', async () => {
    await tela.abrir();
    await tela.decidir('Comprovante de renda', 'Não aceito');
    await tela.registrar();

    const cartao = tela.documento('Comprovante de renda');
    const motivoDoCampo = cartao.querySelector('select') as HTMLSelectElement;
    const textoDaDecisao = cartao.querySelector('textarea') as HTMLTextAreaElement;
    expect(motivoDoCampo.getAttribute('aria-invalid')).toBe('true');
    expect(textoDaDecisao.getAttribute('aria-invalid')).toBe('true');
    expect(tela.motivoDo(motivoDoCampo)).toContain('Escolha o motivo.');
    expect(tela.motivoDo(textoDaDecisao)).toContain('Escreva o texto.');
    const pendente = tela.documento('Documento de identidade').querySelector('fieldset');
    expect(tela.motivoDo(pendente as HTMLElement)).toBe(
      'Decida se o documento é aceito ou não aceito.',
    );
  });
});
