import { LIMITE_DE_ANEXOS_DO_EDITAL } from '@uniplus/shared-data/envio-de-documentos';
import { describe, expect, it } from 'vitest';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { mensagensDosAnexos } from './anexos-do-edital';

const ID = '01960000-0000-7000-0000-0000000005d1';

function anexo(parcial: Partial<AnexoDoEdital> = {}): AnexoDoEdital {
  return {
    id: ID,
    nomeArquivo: 'cronograma.pdf',
    nome: 'Cronograma',
    progress: 100,
    fase: 'confirmado',
    documentoAPublicarId: ID,
    ...parcial,
  };
}

describe('anexos na publicação', () => {
  it('não acusa nada quando todos estão confirmados e bem nomeados', () => {
    expect(mensagensDosAnexos([anexo()])).toEqual([]);
  });

  it('impede publicar com anexo ainda em envio ou com falha', () => {
    expect(mensagensDosAnexos([anexo({ fase: 'erro' })])).toEqual([
      expect.stringContaining('ainda não foi confirmado'),
    ]);
  });

  it('nomeia o arquivo cujo nome o servidor recusaria', () => {
    expect(mensagensDosAnexos([anexo({ nome: 'a/b' })])).toEqual([
      expect.stringContaining('Anexo cronograma.pdf: O nome do anexo não pode ter'),
    ]);
  });

  it('não acusa excesso com 20 anexos, o limite do edital', () => {
    const todos = Array.from({ length: 20 }, (_, i) =>
      anexo({ id: `${i}`, documentoAPublicarId: `${i}` }),
    );

    expect(mensagensDosAnexos(todos)).toEqual([]);
  });

  it('acusa mais anexos que o limite do edital', () => {
    const muitos = Array.from({ length: LIMITE_DE_ANEXOS_DO_EDITAL + 1 }, (_, i) =>
      anexo({ id: `${i}`, documentoAPublicarId: `${i}` }),
    );

    expect(mensagensDosAnexos(muitos)).toEqual([
      `O edital aceita no máximo ${LIMITE_DE_ANEXOS_DO_EDITAL} anexos.`,
    ]);
  });
});
