import { describe, expect, it } from 'vitest';
import { apresentarDocumento } from './apresentacao-do-documento';

describe('Apresentação do documento', () => {
  it('apresenta data civil em português sem alterar o dia', () => {
    const itens = apresentarDocumento(
      { data: '2027-03-01' },
      { DocumentoDaConfiguracao: { properties: { data: { format: 'date' } } } },
    );
    expect(itens[0].valor).toBe('01/03/2027');
  });
});
