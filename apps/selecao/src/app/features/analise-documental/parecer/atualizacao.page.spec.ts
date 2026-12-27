import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ParecerNaTela, cadastroAberto } from './parecer.testing';

describe('atualização no parecer', () => {
  let tela: ParecerNaTela;
  beforeEach(() => {
    tela = new ParecerNaTela();
  });
  afterEach(() => tela.desmontar());

  it('conserva o texto digitado quando o cadastro muda', async () => {
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Confira o documento.');
    await tela.clicar('Atualizar cadastro');
    await tela.responder(cadastroAberto({ numeroInscricao: '2' }), '"2"');
    const texto = tela.documento('Comprovante de renda').querySelector('textarea');
    expect(texto?.value).toBe('Confira o documento.');
  });
});
