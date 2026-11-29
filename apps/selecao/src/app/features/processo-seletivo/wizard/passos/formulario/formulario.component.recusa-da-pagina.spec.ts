import { describe, expect, it } from 'vitest';

import { comInscricao } from './formulario-de-inscricao.testing';
import { conteudoDaInscricao } from './formularios-do-rascunho';
import { GravacaoDosFormularios } from './servicos/gravacao-dos-formularios.service';
import {
  PROBLEM_JSON,
  PROCESSO,
  proximoPasso,
  ROTA_INSCRICAO,
  ROTA_PROCESSO,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

const INSCRICOES = new Set(['INSCRICAO']);

describe('FormularioPassoComponent: recusa da página', () => {
  let fixture: ContextoDoPasso['fixture'];
  let store: ContextoDoPasso['store'];
  let controller: ContextoDoPasso['controller'];

  usarPasso((montado) => {
    ({ fixture, store, controller } = montado);
  });

  it('a recusa do tipo e a do bloco da página aparecem juntas, ambas sob a mesma página', async () => {
    const conteudo = conteudoDaInscricao(store.draft().formulario, INSCRICOES);
    const pagina = conteudo.paginas?.find((candidata) => candidata.codigo !== 'DADOS_BASICOS');
    expect(pagina).toBeDefined();
    store.patchObjectSection(
      'formulario',
      comInscricao(store.draft().formulario, {
        ...conteudo,
        itens:
          conteudo.itens?.map((i) => (i.fatoCodigo === 'PCD' ? { ...i, rotulo: 'Outro' } : i)) ??
          [],
      }),
    );

    const gravacao = fixture.componentInstance.persistir();
    controller.expectOne(ROTA_PROCESSO).flush(PROCESSO);
    await proximoPasso();
    controller
      .expectOne((r) => r.method === 'PUT' && r.url === `${ROTA_INSCRICAO}/itens`)
      .flush(
        {
          type: 'about:blank',
          title: 'Recusado.',
          status: 422,
          code: 'uniplus.validacao',
          traceId: '00000000000000000000000000000004',
          errors: [
            {
              field: 'paginas[0].tipo',
              code: 'uniplus.validacao.obrigatorio',
              message: 'O tipo da página é obrigatório.',
            },
            {
              field: 'paginas[0].bloco',
              code: 'uniplus.validacao.obrigatorio',
              message: 'O bloco da página é obrigatório.',
            },
          ],
        },
        { status: 422, statusText: 'Unprocessable Entity', headers: PROBLEM_JSON },
      );
    await proximoPasso();
    controller.expectOne(ROTA_PROCESSO).flush(PROCESSO);

    const resultado = await gravacao;
    const recusas = fixture.debugElement.injector.get(GravacaoDosFormularios).recusas();
    expect(resultado.valid).toBe(false);
    expect(recusas.get('INSCRICAO')?.porPagina.get(pagina?.codigo ?? '')).toEqual([
      'O tipo da página é obrigatório.',
      'O bloco da página é obrigatório.',
    ]);
    expect(recusas.get('INSCRICAO')?.gerais).toEqual([]);
  });
});
