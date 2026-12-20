import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';

import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { testarPendenciaDoPasso } from '../../shared/gravacao/cenarios-de-pendencia.testing';
import { abrirPasso, criarPassoDeVagas } from './passo-de-vagas.testing';
import { regrasDoPreenchimento } from './regras-do-preenchimento.testing';
import { quantidadeSimulada, simulada } from './simulacao.testing';
import {
  ACEITA_AS_OPCOES,
  AC_MODALIDADE,
  BASE,
  LB_PPI,
  LB_Q,
  MODALIDADES_DA_OFERTA,
  OFERTAS_DA_DISTRIBUICAO,
  OFERTA_DA_DISTRIBUICAO,
  PROCESSO_ID,
  declararUmaOpcaoJaGravada,
  comReleitura,
  distribuicaoComModalidades,
} from './vagas.testing';

const ROTA_PROCESSO_LIDO_TESTE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const ROTA_DISTRIBUICAO_TESTE = `${ROTA_PROCESSO_LIDO_TESTE}/distribuicao-vagas`;

async function prepararVagas() {
  const passo = await criarPassoDeVagas([ACEITA_AS_OPCOES]);
  declararUmaOpcaoJaGravada(passo.store);
  abrirPasso(passo, {
    ofertas: OFERTAS_DA_DISTRIBUICAO,
    modalidades: MODALIDADES_DA_OFERTA,
    regras: (tipo) =>
      regrasDoPreenchimento([distribuicaoComModalidades()]).filter((r) => r.tipo.codigo === tipo),
  });
  passo.store.processoSeletivoId.set(PROCESSO_ID);
  passo.store.patchObjectSection('vagas', { ofertas: [distribuicaoComModalidades()] });
  passo.fixture.detectChanges();
  simularDistribuicao(passo);
  return { ...passo, componente: passo.fixture.componentInstance };
}

function simularDistribuicao(passo: Awaited<ReturnType<typeof criarPassoDeVagas>>): void {
  passo.servicos.simulacao.simular();
  passo.controller.expectOne(`${ROTA_DISTRIBUICAO_TESTE}/simulacao`).flush([
    simulada(OFERTA_DA_DISTRIBUICAO, {
      quadro: [
        quantidadeSimulada(LB_PPI, 'LB_PPI', 10),
        quantidadeSimulada(LB_Q, 'LB_Q', 10),
        quantidadeSimulada(AC_MODALIDADE, 'AC', 80),
      ],
      totalDeVagasDoEdital: 100,
    }),
  ]);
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

it('recusa a gravação quando a distribuição é rejeitada', async () => {
  const passo = await prepararVagas();
  const gravacao = passo.componente.persistir();
  passo.controller.expectOne(ROTA_DISTRIBUICAO_TESTE).flush(
    {
      title: 'A quantidade de vagas de uma modalidade não pode ser negativa',
      status: 422,
      code: 'uniplus.selecao.configuracao_distribuicao_vagas.quantidade_vaga_negativa',
    },
    { status: 422, statusText: 'Unprocessable Entity' },
  );
  expect((await comReleitura(passo.controller, gravacao)).valid).toBe(false);
  passo.controller.verify();
});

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
