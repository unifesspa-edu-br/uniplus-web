import { describe, expect, it } from 'vitest';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { formularioDoRascunho } from './formulario-de-inscricao.testing';
import { formularioDoCodigo } from './formularios-do-rascunho';
import {
  PROCESSO_COM_DERIVACOES,
  ROTA_PROCESSO,
  proximoPasso,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

describe('Aplicação de modelo sem resposta no cabeçalho', () => {
  let contexto: ContextoDoPasso;
  usarPasso((montagem) => {
    contexto = montagem;
  });

  it('mantém o tratamento da aplicação sem criar pendência do passo', async () => {
    contexto.comModelosCarregados();
    adicionarFormularioNovo(contexto);
    const aplicacao = contexto.escolherEAplicar('NOVO', 'insc');
    contexto.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
    await proximoPasso();
    contexto.controller
      .expectOne((r) => r.method === 'PUT' && r.url.endsWith('/formularios/NOVO'))
      .error(new ProgressEvent('error'));
    await aplicacao;
    const gravacao = contexto.fixture.debugElement.injector.get(GravacaoDoProcesso);
    expect(gravacao.gravacaoSemResposta()).toBeNull();
    expect(formularioDoCodigo(contexto.store.draft().formulario, 'NOVO')?.gravado).toBe(false);
  });
});

function adicionarFormularioNovo(contexto: ContextoDoPasso): void {
  contexto.store.patchObjectSection('formulario', {
    formularios: [
      ...contexto.store.draft().formulario.formularios,
      formularioDoRascunho(conteudoInicial(), { codigo: 'NOVO', gravado: false }),
    ],
  });
}
