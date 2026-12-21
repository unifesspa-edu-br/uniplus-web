import { afterEach, describe, expect, it } from 'vitest';

import { resumoDaRecusa } from '../../shared/resumo-da-recusa';
import { recusaNoResumoDoDesempate } from './recusas-do-desempate';
import { GravacaoDoDesempate } from './gravacao-do-desempate.service';

import { PROCESSO_ID, ROTA_DESEMPATE, criterio } from './desempate.areas-enem.dados.testing';
import {
  comQuadroGravado,
  conferirERestaurar,
  montar,
} from './desempate.areas-enem.montagem.testing';

describe('Resumo da recusa do desempate', () => {
  afterEach(conferirERestaurar);

  it('em falha do servidor, mantém a explicação conhecida sem marcar o campo', async () => {
    const montagem = await montar();
    montagem.store.processoSeletivoId.set(PROCESSO_ID);
    comQuadroGravado(montagem);
    montagem.store.patchSection('desempate', [criterio(['REDACAO'])]);
    const gravacao = montagem.componente.persistir();
    montagem.controller
      .expectOne((requisicao) => requisicao.url.endsWith(ROTA_DESEMPATE))
      .flush(
        {
          title: 'Falha do servidor.',
          status: 500,
          code: 'falha',
          errors: [
            {
              field: 'criterios[0].areas[0]',
              code: 'uniplus.selecao.criterio_desempate.area_repetida',
              message: 'Mensagem da API.',
            },
          ],
        },
        {
          status: 500,
          statusText: 'Internal Server Error',
          headers: { 'content-type': 'application/problem+json' },
        },
      );
    await new Promise((resolve) => setTimeout(resolve));
    montagem.controller
      .expectOne((requisicao) =>
        requisicao.url.endsWith(`/api/selecao/processos-seletivos/${PROCESSO_ID}`),
      )
      .flush({ id: PROCESSO_ID, classificacao: null, opcoesDosDados: [], criteriosDesempate: [] });
    expect((await gravacao).messages).toEqual([
      'Critério de desempate 1: a área Redação aparece mais de uma vez na ordem de desempate.',
    ]);
    expect(
      montagem.fixture.debugElement.injector.get(GravacaoDoDesempate).recusasDoCriterio(0).size,
    ).toBe(0);
  });
});

describe('Motivo da recusa do desempate sem mensagem', () => {
  const criterios = [criterio(['REDACAO'])];
  const explicar = (erro: { field: string; code: string; message: string }) =>
    recusaNoResumoDoDesempate(erro, criterios, (codigo) => codigo);

  it.each(['', '   '])('não inventa motivo para mensagem vazia ou só espaços: %j', (message) => {
    expect(explicar({ field: 'criterios[0]', code: 'outro', message })).toBeNull();
    expect(explicar({ field: 'criterios[0].regra', code: 'outro', message })).toBeNull();
  });

  it('mostra o título quando a causa não tem mensagem nem explicação', () => {
    const problema = {
      type: 'about:blank',
      traceId: 'teste',
      title: 'T',
      status: 400,
      code: 'raiz',
      errors: [{ field: 'criterios[0]', code: 'outro', message: '' }],
    };
    expect(resumoDaRecusa(problema, explicar, () => problema.title)).toEqual(['T (código outro)']);
  });

  it('mantém a explicação conhecida quando a mensagem está vazia', () => {
    expect(
      explicar({
        field: 'criterios[0].areas[0]',
        code: 'uniplus.selecao.criterio_desempate.area_repetida',
        message: '',
      }),
    ).toBe(
      'Critério de desempate 1: a área REDACAO aparece mais de uma vez na ordem de desempate.',
    );
  });
});
