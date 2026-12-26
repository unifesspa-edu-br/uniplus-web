import { describe, expect, it } from 'vitest';

import { exigenciaAtendida } from './atendimento-das-exigencias';
import {
  documento,
  documentoRepetido,
  FAMILIA,
  MAE,
  ou,
  PAI,
} from './documentos-avaliados.testing';
import { regrasDeDocumentos } from './regras-de-documentos';

const PASSAPORTE = documento('Passaporte', { grupos: [ou('b1')] });

const regrasComRg = (situacaoDoPai: string) =>
  regrasDeDocumentos(
    [
      PASSAPORTE,
      documentoRepetido('RG', 'o2', 'SATISFEITA'),
      documentoRepetido('RG', 'o3', situacaoDoPai),
    ],
    [FAMILIA],
    { FAMILIA: [MAE, PAI] },
  );

const atendeOPassaporte = (situacaoDoPai: string, ...atendidas: string[]): boolean =>
  exigenciaAtendida('exigencia-Passaporte:', regrasComRg(situacaoDoPai), new Set(atendidas));

describe('exigência atendida pelo grupo em que está', () => {
  it('o documento que junta pessoas atende a escolha quando todas o enviaram', () => {
    expect(atendeOPassaporte('SATISFEITA', 'exigencia-RG:o2', 'exigencia-RG:o3')).toBe(true);
  });

  it('não atende a escolha enquanto há pessoa de quem ainda não se sabe se ele é pedido', () => {
    expect(atendeOPassaporte('PODE_SER_EXIGIDO', 'exigencia-RG:o2')).toBe(false);
  });
});
