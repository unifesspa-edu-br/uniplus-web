import { formatarDataBr } from '@uniplus/shared-utils';
import { describe, expect, it } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import { fraseDoUltimoEnvio, rotuloDaParte } from './rotulos-do-envio';

describe('rotuloDaParte', () => {
  it('diz o número, o total de partes, os CPFs e que o retorno está pendente', () => {
    expect(rotuloDaParte(parteDoEnvio(2, { totalDeCpfs: 1000 }), 3)).toBe(
      'Parte 2 de 3, 1.000 CPFs, retorno pendente',
    );
  });

  it('diz quando o retorno foi recebido pela última vez', () => {
    const parte = parteDoEnvio(1, {
      recebidoEm: ['2026-10-27T15:00:00Z', '2026-10-29T15:00:00Z'],
    });

    expect(rotuloDaParte(parte, 2)).toBe(
      `Parte 1 de 2, 1.000 CPFs, recebido em ${formatarDataBr('2026-10-29T15:00:00Z', 'short')}`,
    );
  });

  it('usa o singular para um CPF só', () => {
    expect(rotuloDaParte(parteDoEnvio(2, { totalDeCpfs: 1 }), 2)).toBe(
      'Parte 2 de 2, 1 CPF, retorno pendente',
    );
  });
});

describe('fraseDoUltimoEnvio', () => {
  it('diz quando o envio foi gerado, quantos CPFs levou e em quantas partes', () => {
    const envio = envioAoInep({
      partes: [parteDoEnvio(1), parteDoEnvio(2, { totalDeCpfs: 1 })],
    });

    expect(fraseDoUltimoEnvio(envio)).toBe(
      `Último envio, gerado em ${formatarDataBr(envio.geradoEm, 'datetime')}: 1.001 CPFs em 2 partes`,
    );
  });

  it('usa o singular para uma parte só', () => {
    const envio = envioAoInep({ partes: [parteDoEnvio(1, { totalDeCpfs: 1 })] });

    expect(fraseDoUltimoEnvio(envio)).toContain(': 1 CPF em 1 parte');
  });
});
