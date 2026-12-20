import { afterEach, beforeEach, expect, it } from 'vitest';
import { GravacaoDasVagas } from './servicos/gravacao-das-vagas.service';
import {
  montarPassoDeOpcoes,
  proximoTick,
  ROTA_OPCOES,
  SEM_CORPO,
  type PassoDeOpcoesDeCurso,
} from './vagas.opcoes.testing';
import { BASE, OFERTA, OUTRA_OFERTA, PROCESSO_ID, ROTA_DISTRIBUICAO } from './vagas.testing';

let passo: PassoDeOpcoesDeCurso;
beforeEach(async () => {
  passo = await montarPassoDeOpcoes();
  passo.gravado(1);
  passo.ofertas(OFERTA, OUTRA_OFERTA);
  passo.escolherNumero('2');
});
afterEach(() => passo.encerrar());

it('informa que a gravação pode ter ocorrido quando a resposta se perde', async () => {
  const gravacao = passo.fixture.debugElement.injector
    .get(GravacaoDasVagas)
    .gravar(PROCESSO_ID, { ordemDeOcupacao: ['AC'], quadroDeRemanejamento: [] });
  passo.controller.expectOne(ROTA_DISTRIBUICAO).flush(null, SEM_CORPO);
  await proximoTick();
  passo.controller.expectOne(ROTA_OPCOES).flush(null, SEM_CORPO);
  await proximoTick();
  passo.controller
    .expectOne(`${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/preenchimento-das-vagas`)
    .error(new ProgressEvent('error'));
  expect(await gravacao).toMatchObject({
    valid: false,
    messages: [
      'A distribuição de vagas foi gravada. Não foi possível confirmar se o preenchimento das vagas foi gravado; confira ao reabrir o passo.',
    ],
  });
  expect(passo.store.vagasGravadasDefasadas()).toBe(true);
});
