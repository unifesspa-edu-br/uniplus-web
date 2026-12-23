import { HttpContext } from '@angular/common/http';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import {
  andamentoDoCalculoRequest,
  situacaoDaImportacaoRequest,
} from './confirmacoes-da-importacao-das-notas.request';

const ETAPA = { processoSeletivoId: 'p/1', etapaId: 'e 2' };
const ROTA =
  'http://api/api/selecao/processos-seletivos/p%2F1/etapas/e%202/confirmacoes-da-importacao-das-notas';

const naTela = (context: unknown) =>
  (context as HttpContext).get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA);

describe('leituras da confirmação da importação das notas', () => {
  it('lê a situação e o andamento pela etapa, com a recusa de permissão na própria tela', () => {
    const situacao = situacaoDaImportacaoRequest('http://api', ETAPA);
    const andamento = andamentoDoCalculoRequest('http://api', ETAPA);

    expect([situacao.url, andamento.url]).toEqual([ROTA, `${ROTA}/andamento-do-calculo`]);
    expect([naTela(situacao.context), naTela(andamento.context)]).toEqual([true, true]);
  });
});
