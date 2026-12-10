import { describe, expect, it } from 'vitest';
import {
  REFERENCIA_DA_RECUSA_DE_TESTE,
  recusaComReferencia,
} from '../../shared/gravacao/recusa-do-servidor.testing';
import {
  montarPassoComCascata,
  ROTA_CASCATA_TESTE,
  ROTA_DISTRIBUICAO_TESTE,
  ROTA_PROCESSO_LIDO_TESTE,
} from './vagas.cascata.testing';
import { comReleitura, distribuicaoComCascata, tick } from './vagas.testing';

async function gravarDistribuicaoComFalhaNaCascata() {
  const passo = await montarPassoComCascata();
  passo.store.patchObjectSection('vagas', { ofertas: [distribuicaoComCascata()] });
  passo.detectar();
  passo.simularEConferirDistribuicao();
  passo.escolherRegraCascataNaTela('REMANEJ-CASCATA-LEI-12711|v1');
  const gravacao = passo.componente.persistir();
  passo.controller
    .expectOne(ROTA_DISTRIBUICAO_TESTE)
    .flush(null, { status: 204, statusText: 'OK' });
  await tick();
  const recusa = recusaComReferencia(422, 'A matriz diverge da regra.');
  passo.controller.expectOne(ROTA_CASCATA_TESTE).flush(recusa.corpo, recusa.opcoes);
  await tick();
  return { passo, gravacao };
}

describe('derivações após a gravação parcial das vagas', () => {
  it('atualiza as derivações da oferta quando a cascata é recusada', async () => {
    const { passo, gravacao } = await gravarDistribuicaoComFalhaNaCascata();
    const derivacoes = [{ codigoDado: 'MODALIDADE', regras: [] }];
    passo.controller.expectOne(ROTA_PROCESSO_LIDO_TESTE).flush({
      distribuicaoVagas: [],
      derivacoesDaOferta: derivacoes,
    });
    const resultado = await comReleitura(passo.controller, gravacao);
    expect(passo.store.oferta.derivacoesDaOferta()).toEqual(derivacoes);
    expect(resultado.valid).toBe(false);
    expect(resultado.referenciaAoSuporte).toEqual(REFERENCIA_DA_RECUSA_DE_TESTE);
    passo.controller.verify();
  });
});
