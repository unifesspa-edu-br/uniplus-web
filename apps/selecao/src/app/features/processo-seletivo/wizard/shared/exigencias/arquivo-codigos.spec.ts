import { describe, expect, it } from 'vitest';
import { limitesDoArquivo } from './arquivo-da-exigencia';

describe('formatos herdados', () => {
  it('preserva os códigos recebidos do catálogo', () => {
    const limites = limitesDoArquivo({ formatosAceitos: ['PDF', 'DOCX'] });
    expect(limites.formatosPermitidos).toEqual({
      tipo: 'lista',
      itens: [
        { formato: 'PDF', tamanhoMaximoBytes: null },
        { formato: 'DOCX', tamanhoMaximoBytes: null },
      ],
    });
  });
});
