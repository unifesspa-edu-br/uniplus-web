import { beforeEach, describe, expect, it } from 'vitest';
import {
  PROCESSO_COM_DERIVACOES,
  PROBLEM_JSON,
  ROTA_APLICACAO,
  ROTA_PROCESSO,
  proximoPasso,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

describe('recusas de formato na aplicação do modelo', () => {
  let contexto: ContextoDoPasso;
  usarPasso((valor) => {
    contexto = valor;
  });
  beforeEach(() => contexto.comModelosCarregados());

  it('mostra todas as posições recusadas e orienta como corrigir', async () => {
    const aplicacao = contexto.escolherEAplicar('INSCRICAO', 'insc');
    contexto.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
    await proximoPasso();
    contexto.controller.expectOne(ROTA_APLICACAO).flush(
      {
        type: 'about:blank',
        title: 'Modelo recusado',
        status: 422,
        code: 'uniplus.selecao.validacao',
        traceId: '',
        errors: [0, 1].map((indice) => ({
          field: `modelo.conjuntoDeDocumentos.documentosExigidos[${indice}].requisitos.formatosPermitidos`,
          code: 'uniplus.formato.incompativel',
          message: 'Formato incompatível.',
        })),
      },
      { status: 422, statusText: 'Unprocessable Entity', headers: PROBLEM_JSON },
    );
    await aplicacao;
    contexto.fixture.detectChanges();
    const recusa = contexto.host.querySelector('#form-0-recusa-modelo')?.textContent ?? '';
    expect(recusa).toContain('Documento 1: Formato incompatível.');
    expect(recusa).toContain('Documento 2: Formato incompatível.');
    expect(recusa).toContain('Revise o documento no modelo de formulário.');
  });
});
