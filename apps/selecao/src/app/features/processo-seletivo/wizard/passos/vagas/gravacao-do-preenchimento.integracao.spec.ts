import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDasVagas } from './servicos/gravacao-das-vagas.service';
import { EscolhaDoPreenchimento } from './servicos/escolha-do-preenchimento.service';
import {
  montarPassoDeOpcoes,
  proximoTick,
  recusa422,
  ROTA_OPCOES,
  ROTA_PROCESSO_RELIDO,
  SEM_CORPO,
  type PassoDeOpcoesDeCurso,
} from './vagas.opcoes.testing';
import {
  BASE,
  comReleitura,
  OFERTA,
  OUTRA_OFERTA,
  PROCESSO_ID,
  ROTA_DISTRIBUICAO,
} from './vagas.testing';

describe('gravação do preenchimento no passo Vagas', () => {
  let passo: PassoDeOpcoesDeCurso;
  const rota = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/preenchimento-das-vagas`;
  const bloco = { ordemDeOcupacao: ['AC'], quadroDeRemanejamento: [] };
  beforeEach(async () => {
    passo = await montarPassoDeOpcoes();
    passo.gravado(1);
    passo.ofertas(OFERTA, OUTRA_OFERTA);
    passo.escolherNumero('2');
  });
  afterEach(() => passo.encerrar());

  async function gravarDistribuicaoEOpcoes(): Promise<void> {
    passo.controller.expectOne(ROTA_DISTRIBUICAO).flush(null, SEM_CORPO);
    await proximoTick();
    passo.controller.expectOne(ROTA_OPCOES).flush(null, SEM_CORPO);
    await proximoTick();
  }

  it('grava o bloco depois da distribuição e das opções e antes da releitura', async () => {
    const gravacao = passo.fixture.debugElement.injector
      .get(GravacaoDasVagas)
      .gravar(PROCESSO_ID, bloco);
    passo.controller.expectNone(rota);
    await gravarDistribuicaoEOpcoes();
    passo.controller.expectNone(ROTA_PROCESSO_RELIDO);
    const pedido = passo.controller.expectOne(rota);
    expect(pedido.request.body).toEqual(bloco);
    pedido.flush(null, SEM_CORPO);
    await expect(comReleitura(passo.controller, gravacao)).resolves.toEqual({ valid: true });
  });

  it('não envia preenchimento quando o bloco está ausente', async () => {
    const gravacao = passo.fixture.debugElement.injector.get(GravacaoDasVagas).gravar(PROCESSO_ID);
    await gravarDistribuicaoEOpcoes();
    passo.controller.expectNone(rota);
    await expect(comReleitura(passo.controller, gravacao)).resolves.toEqual({ valid: true });
  });

  it('informa quando não é possível confirmar a gravação do preenchimento', async () => {
    const gravacao = passo.fixture.debugElement.injector
      .get(GravacaoDasVagas)
      .gravar(PROCESSO_ID, bloco);
    await gravarDistribuicaoEOpcoes();
    passo.controller.expectOne(rota).error(new ProgressEvent('error'));
    const resultado = await gravacao;
    expect(resultado).toMatchObject({ valid: false });
    expect(passo.store.vagasGravadasDefasadas()).toBe(true);
    passo.controller.expectNone(ROTA_PROCESSO_RELIDO);
  });

  it('informa a distribuição gravada e conserva a recusa do campo', async () => {
    const servico = passo.fixture.debugElement.injector.get(EscolhaDoPreenchimento);
    const gravacao = passo.fixture.debugElement.injector
      .get(GravacaoDasVagas)
      .gravar(PROCESSO_ID, bloco);
    await gravarDistribuicaoEOpcoes();
    const { body, opts } = recusa422('invalido');
    const errors = [
      { code: 'ordem_invalida', field: 'ordemDeOcupacao', message: 'Ordem inválida.' },
    ];
    passo.controller.expectOne(rota).flush({ ...body, errors }, opts);
    const resultado = await gravacao;
    expect(resultado).toMatchObject({
      valid: false,
      messages: [
        'A distribuição de vagas foi gravada. O preenchimento das vagas não: Ordem inválida.',
      ],
    });
    expect(servico.recusasDe('ordem')).toEqual([
      expect.objectContaining({ texto: 'Ordem inválida.' }),
    ]);
    expect(passo.store.vagasGravadasDefasadas()).toBe(true);
    passo.controller.expectNone(ROTA_PROCESSO_RELIDO);
  });
});
