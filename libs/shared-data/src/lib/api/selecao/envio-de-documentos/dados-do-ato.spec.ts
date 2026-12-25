import { describe, expect, it } from 'vitest';

import { corpoComumDoAto } from './dados-do-ato';

const PRINCIPAL = '01960000-0000-7000-0000-0000000000a1';
const ANEXO = '01960000-0000-7000-0000-0000000000a2';
const dados = { numero: '  ', dataDoAto: '2026-10-19', assinante: ' Pró-reitoria de Ensino ' };

describe('corpoComumDoAto', () => {
  it('apara o assinante e deixa ausentes o número em branco e a lista vazia de anexos', () => {
    expect(corpoComumDoAto(dados, PRINCIPAL, [])).toEqual({
      numero: null,
      dataDoAto: '2026-10-19',
      assinante: 'Pró-reitoria de Ensino',
      documentoPrincipalId: PRINCIPAL,
    });
  });

  it('leva cada anexo com o documento e o nome aparado', () => {
    const corpo = corpoComumDoAto({ ...dados, numero: ' 03/2026 ' }, PRINCIPAL, [
      { documentoAPublicarId: ANEXO, nome: ' Planilha ' },
    ]);

    expect(corpo.numero).toBe('03/2026');
    expect(corpo.anexos).toEqual([{ documentoId: ANEXO, nome: 'Planilha' }]);
  });
});
