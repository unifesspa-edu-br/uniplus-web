import { describe, expect, it } from 'vitest';
import { TelaDaVotacao, VOTACAO_ABERTA } from './votacao.testing';

describe('cadastro na votação', () => {
  it('não oferece a atualização do cadastro', async () => {
    const tela = new TelaDaVotacao();
    await tela.abrirCom(VOTACAO_ABERTA);
    expect(tela.todos('sel-atualizacao')).toHaveLength(0);
    tela.desmontar();
  });
});
