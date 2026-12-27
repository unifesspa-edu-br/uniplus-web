import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ParecerNaTela, cadastroAberto } from '../parecer/parecer.testing';

describe('reserva no cadastro aberto', () => {
  let tela: ParecerNaTela;
  beforeEach(() => {
    tela = new ParecerNaTela();
  });
  afterEach(() => tela.desmontar());

  it('mostra a reserva a outra pessoa e não oferece assumir', async () => {
    await tela.abrir(
      cadastroAberto({
        situacao: SituacaoDoCadastroCodigo.DISPONIVEL,
        reservado: true,
        reservadoA: [{ designacaoId: 'd1', nome: 'Pessoa Avaliadora' }],
      }),
    );
    expect(tela.texto()).toContain('Reservado a Pessoa Avaliadora, que fez a pré-análise.');
    expect(tela.texto()).not.toContain('Você pode atribuí-lo');
    expect(tela.todos('sel-assumir-cadastro button')).toHaveLength(0);
  });

  it('não mostra a reserva depois que o cadastro foi assumido', async () => {
    await tela.abrir(cadastroAberto({ reservado: true, reservadoAMim: true }));
    expect(tela.texto()).not.toContain('Reservado a você');
  });
});
