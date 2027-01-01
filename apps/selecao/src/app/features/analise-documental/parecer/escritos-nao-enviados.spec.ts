import { afterEach, describe, expect, it, vi } from 'vitest';

import { cadastroAberto, ParecerNaTela } from './parecer.testing';

describe('escritos não enviados', () => {
  let tela: ParecerNaTela | undefined;

  afterEach(() => {
    try {
      tela?.desmontar();
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('parecer e devolução não são gravados no armazenamento do navegador', async () => {
    const armazenamentos = [JSON.stringify(localStorage), JSON.stringify(sessionStorage)];
    tela = new ParecerNaTela();
    const gravar = vi.spyOn(Storage.prototype, 'setItem');
    await tela.abrir(cadastroAberto({ podeDevolver: true, impedimentosDaDevolucao: [] }));
    await tela.naoAceitar('Comprovante de renda', 'Falta uma página.');
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('dialog textarea'), 'Conferir a renda.');
    tela.desmontar();
    tela = undefined;
    expect(gravar).not.toHaveBeenCalled();
    expect(JSON.stringify(localStorage)).toBe(armazenamentos[0]);
    expect(JSON.stringify(sessionStorage)).toBe(armazenamentos[1]);
  });
});
