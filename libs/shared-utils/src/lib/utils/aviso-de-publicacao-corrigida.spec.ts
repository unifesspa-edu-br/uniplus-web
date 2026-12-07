import { describe, expect, it } from 'vitest';

import {
  avisoDePublicacaoCorrigida,
  avisoDePublicacaoSubstituida,
} from './aviso-de-publicacao-corrigida';

describe('avisos de publicação', () => {
  it('apresenta a retificação e o documento em processamento', () => {
    expect(avisoDePublicacaoCorrigida('retificacao', 'Retificação nº 1')).toEqual({
      aviso: 'Retificado por Retificação nº 1',
      semDocumento:
        'Retificado por Retificação nº 1. O documento de Retificação nº 1 está em processamento.',
    });
  });

  it('apresenta a errata e o documento em processamento', () => {
    expect(avisoDePublicacaoCorrigida('errata', 'Errata nº 1')).toEqual({
      aviso: 'Teve errata: Errata nº 1',
      semDocumento: 'Teve errata: Errata nº 1. O documento de Errata nº 1 está em processamento.',
    });
  });

  it('formata a data de uma nova publicação', () => {
    expect(avisoDePublicacaoSubstituida('2027-01-10')).toBe('Publicado novamente em 10/01/2027');
  });
});
