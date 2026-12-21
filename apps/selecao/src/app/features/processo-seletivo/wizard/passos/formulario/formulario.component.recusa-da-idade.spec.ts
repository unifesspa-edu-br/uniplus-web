import { describe, expect, it } from 'vitest';
import {
  PROBLEM_JSON,
  PROCESSO,
  ROTA_PROCESSO,
  proximoPasso,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

describe('Recusa da política da idade', () => {
  let contexto: ContextoDoPasso;
  usarPasso((montado) => {
    contexto = montado;
  });

  it('conta uma causa como um erro depois de gravar os formulários', async () => {
    const gravacao = contexto.fixture.componentInstance.persistir();
    contexto.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO);
    await proximoPasso();
    contexto.controller.expectOne(`${ROTA_PROCESSO}/referencia-temporal-dados`).flush(
      {
        type: 'about:blank',
        title: 'Recusado',
        status: 422,
        code: 'recusa',
        traceId: '',
        errors: [{ field: 'faseId', message: 'Fase ausente.', code: 'fase.ausente' }],
      },
      { status: 422, statusText: 'Unprocessable Entity', headers: PROBLEM_JSON },
    );
    expect((await gravacao).messages).toEqual([
      'Os formulários foram gravados. Fase de referência da apuração: Fase ausente. (código fase.ausente)',
    ]);
  });
});
