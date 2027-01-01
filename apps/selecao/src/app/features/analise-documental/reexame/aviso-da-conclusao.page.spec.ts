import { afterEach, describe, expect, it } from 'vitest';

import {
  IDENTIDADE,
  RENDA,
  aguardando,
  concluido,
  identidade,
} from './conclusao-do-reexame.testing';
import {
  AGUARDANDO_VERIFICACAO,
  CONCLUIDO,
  ReexameNaTela,
  reenviado,
  reexameAberto,
} from './reexame.testing';

const AINDA_FALTA = 'Conclusão registrada. Ainda falta: Documento de identidade, Integrante 1.';
const REGISTRADO = 'Conclusão registrada.';

describe('aviso da conclusão do reexame', () => {
  let tela: ReexameNaTela | undefined;

  afterEach(() => {
    tela?.desmontar();
    tela = undefined;
  });

  async function abrirComPendenteEAguardando(): Promise<ReexameNaTela> {
    tela = await new ReexameNaTela().abrirReexame(
      reexameAberto({
        situacao: AGUARDANDO_VERIFICACAO,
        itens: [reenviado(), aguardando(identidade())],
      }),
    );
    return tela;
  }

  async function concluirPrimeiro(t: ReexameNaTela): Promise<void> {
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    await t.responderConclusao(t.pedidoDaConclusao());
  }

  it('sai quando a pessoa envia de novo e a API recusa', async () => {
    const t = await abrirComPendenteEAguardando();
    await concluirPrimeiro(t);
    await t.relerCom(
      reexameAberto({ situacao: AGUARDANDO_VERIFICACAO, itens: [concluido(), identidade()] }),
    );
    expect(t.texto()).toContain(REGISTRADO);

    await t.naoAceitar(IDENTIDADE, 'Falta a folha.');
    await t.clicar('Concluir reexame');
    await t.recusar(t.pedidoDaConclusao(), 422, {
      code: 'uniplus.selecao.parecer_da_banca.resultado_invalido',
      detail: 'API: decisão recusada.',
    });

    expect(t.texto()).toContain('API: decisão recusada.');
    expect(t.texto()).not.toContain(REGISTRADO);
  });

  it('sai com mudança do Atualizar, sem anunciar nem mover o foco de novo', async () => {
    const t = await abrirComPendenteEAguardando();
    await concluirPrimeiro(t);
    await t.relerCom(
      reexameAberto({
        situacao: AGUARDANDO_VERIFICACAO,
        itens: [concluido(), aguardando(identidade())],
      }),
    );
    expect(t.texto()).toContain(AINDA_FALTA);

    await t.clicar('Atualizar reexame');
    const botao = t.botao('Atualizar reexame');
    botao.focus();
    await t.relerCom(
      reexameAberto({
        situacao: CONCLUIDO,
        concluidoEm: '2027-01-12T15:00:00Z',
        itens: [
          concluido(),
          concluido({ itemId: 'i2', exigencia: { id: 'x2', nome: IDENTIDADE } }),
        ],
      }),
    );

    expect(t.texto()).not.toContain(REGISTRADO);
    expect(document.activeElement).toBe(botao);
  });

  it('aparece junto da falha da leitura que segue o registro', async () => {
    const t = await new ReexameNaTela().abrirReexame();
    tela = t;
    await t.aceitar(RENDA);
    await t.clicar('Concluir reexame');
    await t.responderConclusao(t.pedidoDaConclusao());
    await t.recusar(t.pedidoDoReexame(), 500, {});

    expect(t.texto()).toContain(REGISTRADO);
    expect(t.texto()).toContain('Não foi possível carregar o reexame');
  });
});
