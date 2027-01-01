import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  abrirCom,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  pedidoDeAssuncao,
  recusar,
  responder,
  resumo,
  texto,
} from './analise-documental.testing';
import { linhaDoCadastro } from './linha-do-cadastro';
import { VOTACAO_DA_BANCA } from './trabalho-da-banca';

describe('reserva na lista de cadastros', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    http = montar().http;
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
    http.verify();
  });

  it('permite assumir o cadastro reservado a quem lê', async () => {
    const fixture = await abrirCom(http, [cadastro({ reservado: true, reservadoAMim: true })]);
    expect(texto(fixture)).toContain('Reservado a você, que fez a pré-análise.');
    expect(botoes(fixture, 'Assumir')).toHaveLength(1);
  });

  it('explica a reserva a outra pessoa sem oferecer assumir nem dizer sem ação', async () => {
    const fixture = await abrirCom(http, [
      cadastro({
        reservado: true,
        reservadoA: [{ designacaoId: 'd1', nome: 'Pessoa Avaliadora' }],
      }),
    ]);
    expect(texto(fixture)).toContain('Reservado a Pessoa Avaliadora, que fez a pré-análise.');
    expect(texto(fixture)).not.toContain('Sem ação');
    expect(botoes(fixture, 'Assumir')).toHaveLength(0);
  });

  it('informa a quem conduz que pode atribuir com justificativa, mesmo sem nome', async () => {
    const fixture = await abrirCom(
      http,
      [cadastro({ reservado: true, reservadoA: [{ designacaoId: 'd1', nome: null }] })],
      { ...resumo(), podeConduzir: true },
    );
    expect(texto(fixture)).toContain('Reservado a quem fez a pré-análise.');
    expect(texto(fixture)).toContain('Você pode atribuí-lo a outra pessoa, com justificativa.');
    expect(botoes(fixture, 'Assumir')).toHaveLength(0);
  });

  it('na votação sem os campos não apresenta reserva', () => {
    const linha = linhaDoCadastro(cadastro(), {
      resumo: resumo(),
      agora: new Date(),
      trabalho: VOTACAO_DA_BANCA,
    });
    expect(linha.reserva).toBeNull();
    expect(linha.reservadaAOutraPessoa).toBe(false);
  });

  it('mostra a mensagem da recusa de reserva e relê a lista', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await clicar(fixture, 'Assumir');
    recusar(pedidoDeAssuncao(http), 409, {
      code: 'uniplus.selecao.avaliacao.reservada',
      detail: 'Cadastro reservado para outra pessoa.',
    });
    await assentar(fixture);
    await responder(fixture, http, [cadastro({ reservado: true })]);
    expect(texto(fixture)).toContain('Cadastro reservado para outra pessoa.');
    expect(texto(fixture)).toContain('A lista foi atualizada.');
  });
});
