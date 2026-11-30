import { TestBed } from '@angular/core/testing';

import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { testarPendenciaDoPasso } from '../../shared/gravacao/cenarios-de-pendencia.testing';
import {
  montarPassoComCascata,
  ROTA_DISTRIBUICAO_TESTE,
  ROTA_PROCESSO_LIDO_TESTE,
} from './vagas.cascata.testing';
import { distribuicaoComCascata } from './vagas.testing';

async function prepararVagas() {
  const passo = await montarPassoComCascata();
  passo.store.patchObjectSection('vagas', { ofertas: [distribuicaoComCascata()] });
  passo.detectar();
  passo.simularEConferirDistribuicao();
  passo.escolherRegraCascataNaTela('REMANEJ-CASCATA-LEI-12711|v1');
  return passo;
}

testarPendenciaDoPasso(async () => {
  const passo = await prepararVagas();
  return {
    http: passo.controller,
    quandoEstavel: () => passo.fixture.whenStable(),
    gravacao: TestBed.inject(GravacaoDoProcesso),
    rota: ROTA_DISTRIBUICAO_TESTE,
    iniciar: () => passo.componente.persistir(),
    alterarRascunho: () => alterarRascunho(passo),
    responderLeituras: () => responderLeituras(passo),
  };
});

type PassoDeVagas = Awaited<ReturnType<typeof prepararVagas>>;

function alterarRascunho(passo: PassoDeVagas): void {
  const ofertas = passo.store.draft().vagas.ofertas.map((oferta) => ({
    ...oferta,
    modalidades: oferta.modalidades.map((modalidade) => ({ ...modalidade, nome: 'Outro nome' })),
  }));
  passo.store.patchObjectSection('vagas', { ofertas });
}

function responderLeituras(passo: PassoDeVagas): void {
  for (const leitura of passo.controller.match({ method: 'GET', url: ROTA_PROCESSO_LIDO_TESTE })) {
    leitura.flush({ distribuicaoVagas: [], regrasDerivacao: [] });
  }
}
