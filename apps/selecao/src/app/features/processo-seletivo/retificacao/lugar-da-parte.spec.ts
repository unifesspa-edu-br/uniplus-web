import { esquemasDoDocumentoJaCarregados } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { LUGARES_DAS_PARTES, lugarDaParte } from './lugar-da-parte';
import { DO_LEIAUTE } from './configuracao-preparada/todos-os-resumos.testing';

describe('lugar da parte na conferência', () => {
  it('dá destino a todas as partes editáveis do esquema', () => {
    const propriedades =
      esquemasDoDocumentoJaCarregados['DocumentoDaConfiguracao'].properties ?? {};
    const editaveis = Object.keys(propriedades).filter(
      (parte) => !propriedades[parte].readOnly && !DO_LEIAUTE.includes(parte),
    );
    expect(Object.keys(LUGARES_DAS_PARTES).sort()).toEqual(editaveis.sort());
  });

  it('não dá lugar ao preenchimento sem modalidades', () => {
    expect(
      lugarDaParte('/preenchimentoDasVagas', {
        temModalidades: false,
        identificadorPublicado: false,
      }),
    ).toBeNull();
  });

  it('não dá lugar à identificação com identificador publicado', () => {
    expect(
      lugarDaParte('/identificacao', {
        temModalidades: true,
        identificadorPublicado: true,
      }),
    ).toBeNull();
  });

  it('não dá lugar à parte desconhecida', () => {
    expect(
      lugarDaParte('/fase/identificacao', {
        temModalidades: true,
        identificadorPublicado: false,
      }),
    ).toBeNull();
  });
});
