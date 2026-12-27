import { describe, expect, it } from 'vitest';
import { recusaDoPrazo } from './recusas-do-prazo';

describe('recusa do prazo', () => {
  it('mostra todas as causas em ordem no aviso e junta as mensagens do campo', () => {
    const vista = recusaDoPrazo(
      {
        incerta: false,
        problema: {
          type: 'https://exemplo.org/erros/problema',
          title: 'Prazo recusado',
          status: 422,
          code: 'problema',
          traceId: '',
          errors: [
            { field: 'fim', code: 'primeira', message: 'Primeira mensagem.' },
            { code: 'geral', message: 'Mensagem geral.' },
            { field: 'fim', code: 'segunda', message: 'Segunda mensagem.' },
          ],
        },
      },
      false,
    );

    expect(vista.campos).toEqual({ fim: 'Primeira mensagem. Segunda mensagem.' });
    expect(vista.gerais).toEqual([
      {
        codigo: 'primeira',
        mensagem: 'Primeira mensagem.',
        pagina: 'https://exemplo.org/erros/primeira',
      },
      { codigo: 'geral', mensagem: 'Mensagem geral.', pagina: 'https://exemplo.org/erros/geral' },
      {
        codigo: 'segunda',
        mensagem: 'Segunda mensagem.',
        pagina: 'https://exemplo.org/erros/segunda',
      },
    ]);
  });
});
