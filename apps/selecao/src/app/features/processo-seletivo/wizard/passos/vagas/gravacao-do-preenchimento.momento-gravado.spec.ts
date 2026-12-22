import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDasVagas } from './servicos/gravacao-das-vagas.service';
import {
  montarPassoDeOpcoes,
  proximoTick,
  recusa422,
  ROTA_OPCOES,
  ROTA_PROCESSO_RELIDO,
  SEM_CORPO,
  type PassoDeOpcoesDeCurso,
} from './vagas.opcoes.testing';
import { BASE, OFERTA, OUTRA_OFERTA, PROCESSO_ID, ROTA_DISTRIBUICAO } from './vagas.testing';

const ROTA_PREENCHIMENTO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/preenchimento-das-vagas`;
const REGRA = { codigo: 'momento', versao: '1' };

describe('regra do momento gravada, depois de gravar o passo Vagas', () => {
  let passo: PassoDeOpcoesDeCurso;

  beforeEach(async () => {
    passo = await montarPassoDeOpcoes();
    passo.gravado(1);
    passo.ofertas(OFERTA, OUTRA_OFERTA);
    passo.escolherNumero('2');
    passo.store.oferta.registrarPreenchimentoGravado({});
  });
  afterEach(() => passo.encerrar());

  async function gravar(regraDoMomentoDoRemanejamento?: typeof REGRA) {
    const gravacao = passo.fixture.debugElement.injector.get(GravacaoDasVagas).gravar(PROCESSO_ID, {
      ordemDeOcupacao: ['AC'],
      quadroDeRemanejamento: [],
      regraDoMomentoDoRemanejamento,
    });
    passo.controller.expectOne(ROTA_DISTRIBUICAO).flush(null, SEM_CORPO);
    await proximoTick();
    passo.controller.expectOne(ROTA_OPCOES).flush(null, SEM_CORPO);
    await proximoTick();
    return gravacao;
  }

  it('renova a regra do momento com o processo relido, sem recarregar o passo', async () => {
    const gravacao = gravar();
    await proximoTick();
    await proximoTick();
    passo.controller.expectOne(ROTA_PREENCHIMENTO).flush(null, SEM_CORPO);
    await proximoTick();
    passo.controller.expectOne(ROTA_PROCESSO_RELIDO).flush({
      distribuicaoVagas: [{ modalidades: [] }],
      regrasDerivacao: [],
      preenchimentoDasVagas: { regraDoMomentoDoRemanejamento: REGRA },
    });
    await gravacao;
    expect(passo.store.oferta.momentoDoRemanejamento()).toEqual({ regra: REGRA });
  });

  it('mantém o que estava gravado quando a API recusa o preenchimento', async () => {
    const gravacao = gravar(REGRA);
    await proximoTick();
    await proximoTick();
    const { body, opts } = recusa422('invalido');
    passo.controller.expectOne(ROTA_PREENCHIMENTO).flush(body, opts);
    await gravacao;
    expect(passo.store.oferta.momentoDoRemanejamento()).toEqual({ regra: null });
  });
});
