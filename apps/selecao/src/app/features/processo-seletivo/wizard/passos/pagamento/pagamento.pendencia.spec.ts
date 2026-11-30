import { TestBed } from '@angular/core/testing';
import { FundamentoIsencao } from '@uniplus/shared-data/selecao';

import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { testarPendenciaDoPasso } from '../../shared/gravacao/cenarios-de-pendencia.testing';
import { montarPagamento, ROTA_TAXA } from './pagamento.testing';

testarPendenciaDoPasso(async () => {
  const passo = await montarPagamento();
  passo.store.patchObjectSection('pagamento', pagamentoInicial());
  return {
    http: passo.controller,
    quandoEstavel: () => passo.fixture.whenStable(),
    gravacao: TestBed.inject(GravacaoDoProcesso),
    rota: ROTA_TAXA,
    iniciar: () => passo.componente.persistir(),
    alterarRascunho: () => passo.store.patchObjectSection('pagamento', { valor: '250' }),
  };
});

function pagamentoInicial() {
  return { cobra: true, valor: '150', fundamentos: [FundamentoIsencao.CADASTRO_UNICO] };
}
