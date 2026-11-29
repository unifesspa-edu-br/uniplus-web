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

const recusaDaPagina = {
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
};

describe('FormularioPassoComponent: recusa da página', () => {
  let fixture: ContextoDoPasso['fixture'];
  let store: ContextoDoPasso['store'];
  let controller: ContextoDoPasso['controller'];

  usarPasso((montado) => {
    ({ fixture, store, controller } = montado);
  });

  function alterarPagina() {
    const rascunho = store.draft().formulario;
    const conteudo = conteudoDaInscricao(rascunho, INSCRICOES);
    const pagina = conteudo.paginas?.find((item) => item.codigo !== 'DADOS_BASICOS');
    if (!pagina) throw new Error('Página ausente.');
    const paginas =
      conteudo.paginas?.map((item) =>
        item.codigo === pagina.codigo
          ? { ...item, apresentacao: { ...item.apresentacao, titulo: 'Outro título' } }
          : item,
      ) ?? [];
    store.patchObjectSection('formulario', comInscricao(rascunho, { ...conteudo, paginas }));
    return pagina.codigo;
  }

  async function recusarPagina() {
    controller.expectOne(ROTA_PROCESSO).flush(PROCESSO);
    await proximoPasso();
    controller
      .expectOne((r) => r.method === 'PUT' && r.url === ROTA_INSCRICAO)
      .flush(recusaDaPagina, {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: PROBLEM_JSON,
      });
    await proximoPasso();
    controller.expectOne(ROTA_PROCESSO).flush(PROCESSO);
  }

  it('a recusa do tipo e a do bloco da página aparecem juntas, ambas sob a mesma página', async () => {
    const codigo = alterarPagina();
    const gravacao = fixture.componentInstance.persistir();
    await recusarPagina();
    const resultado = await gravacao;
    const recusas = fixture.debugElement.injector.get(GravacaoDosFormularios).recusas();
    expect(resultado.valid).toBe(false);
    expect(recusas.get('INSCRICAO')?.porPagina.get(codigo)).toEqual([
      'O tipo da página é obrigatório.',
      'O bloco da página é obrigatório.',
    ]);
    expect(recusas.get('INSCRICAO')?.gerais).toEqual([]);
  });
});
