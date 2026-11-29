import { describe, expect, it } from 'vitest';

import { umCronogramaCompleto } from '../cronograma.testing';
import { naFase } from './fases-do-cronograma.edicao';

describe('na fase', () => {
  it('edita só a fase da chave', () => {
    const documento = umCronogramaCompleto();
    const editado = naFase(documento, 'resultado', (fase) => ({
      ...fase,
      tipoFaseCodigo: 'AVALIACAO',
    }));
    const fases = documento.cronograma?.fases ?? [];
    expect(editado).toEqual({
      ...documento,
      cronograma: {
        ...documento.cronograma,
        fases: [fases[0], fases[1], { ...fases[2], tipoFaseCodigo: 'AVALIACAO' }],
      },
    });
  });

  it('não muda nada quando a chave não existe', () => {
    const documento = umCronogramaCompleto();

    expect(naFase(documento, 'inexistente', (fase) => fase)).toBe(documento);
  });
});
