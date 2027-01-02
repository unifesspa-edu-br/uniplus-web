import type { ProblemDetails, RecusaDoComando } from '@uniplus/shared-core/http';
import { mensagemDaRecusa } from './mensagem-da-recusa';

describe('mensagemDaRecusa', () => {
  const problema = (status: number, detail?: string): ProblemDetails => ({
    type: 'https://uniplus.unifesspa.edu.br/erros/julgamento',
    title: 'Título da recusa',
    status,
    code: 'uniplus.selecao.recurso.recusado',
    traceId: '',
    detail,
  });

  const recusaCom = (problemaDoServidor: ProblemDetails, incerta: boolean): RecusaDoComando => ({
    problema: problemaDoServidor,
    incerta,
  });

  it('num 503 com detalhe, devolve o título da recusa', () => {
    expect(
      mensagemDaRecusa(recusaCom(problema(503, 'Detalhe da raiz'), false), 'Alternativa'),
    ).toBe('Título da recusa');
  });
});
