import type { AceitePendente, AceiteRegistrado } from '@uniplus/shared-auth/bootstrap';
import { describe, expect, it } from 'vitest';
import type { components } from './schema';

type Contrato = components['schemas'];

function aceitaOContrato<T>(valor: T): T {
  return valor;
}

describe('tipos do aceite do termo (shared-auth) e contrato da API', () => {
  it('a lista de pendências do contrato serve ao que a janela lê', () => {
    const doContrato = {} as Contrato['AceitePendenteDto'];
    const naJanela: AceitePendente = aceitaOContrato(doContrato);
    expect(naJanela).toBeDefined();
  });

  it('o aceite registrado equivale ao 201 do contrato, nos dois sentidos', () => {
    const doContrato = {} as Contrato['AceiteDoTermoNoUsoDto'];
    const naJanela = {} as AceiteRegistrado;
    const lido: AceiteRegistrado = aceitaOContrato(doContrato);
    const devolvido: Contrato['AceiteDoTermoNoUsoDto'] = aceitaOContrato(naJanela);
    expect([lido, devolvido]).toBeDefined();
  });
});
