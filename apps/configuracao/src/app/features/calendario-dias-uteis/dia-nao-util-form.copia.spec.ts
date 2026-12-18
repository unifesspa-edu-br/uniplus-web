import { DiaNaoUtilCommandItem } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import { ABRANGENCIAS } from './abrangencias.testing';
import { DIA_ESTADUAL, DIA_MUNICIPAL, DIA_NACIONAL_JANEIRO } from './calendario-dias-uteis.testing';
import { comandoDoDiaNaoUtil, grupoDeDiaCopiado } from './dia-nao-util-form';

describe('grupoDeDiaCopiado', () => {
  const institucional = { ...DIA_NACIONAL_JANEIRO, abrangencia: ABRANGENCIAS.INSTITUCIONAL };
  it.each([DIA_ESTADUAL, DIA_MUNICIPAL, DIA_NACIONAL_JANEIRO, institucional])(
    'preserva o comando e valida o dia de abrangência $abrangencia.codigo',
    (dia) => {
      const grupo = grupoDeDiaCopiado(dia);
      const esperado: DiaNaoUtilCommandItem = {
        abrangencia: dia.abrangencia.codigo,
        data: dia.data,
        descricao: dia.descricao,
        uf: dia.uf,
        municipioIbge: dia.municipioIbge,
        municipioNome: dia.municipioNome,
        municipioUf: dia.municipioUf,
      };
      expect(grupo.valid).toBe(true);
      expect(comandoDoDiaNaoUtil(grupo)).toEqual(esperado);
    },
  );
});
