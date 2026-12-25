import { anosCompletos, derivadosDoSistema, idadeEmAnos } from './derivados-do-sistema';

/** Os derivados que o servidor calcula na submissão, calculados aqui só para mostrar. */
describe('derivadosDoSistema', () => {
  const MARABA = { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' };

  it.each([
    ['1966-12-11', '2026-12-10', 59],
    ['1966-12-10', '2026-12-10', 60],
    ['1966-12-09', '2026-12-10', 60],
    ['1964-02-29', '2024-02-28', 59],
    ['1964-02-29', '2024-02-29', 60],
    ['1964-02-29', '2023-02-27', 58],
    ['1964-02-29', '2023-02-28', 59],
  ])('calcula a idade de %s no envio em %s', (nascimento, dia, idade) => {
    expect(derivadosDoSistema({ DATA_NASCIMENTO: nascimento }, null, dia)).toEqual([
      { dadoCodigo: 'IDADE_NA_DATA_DO_ENVIO', valor: idade, exibicao: `${idade} anos` },
    ]);
  });

  it.each(['', '2024-02-30', '2023-02-29'])(
    'não calcula idade para nascimento inválido %s',
    (nascimento) => {
      expect(
        derivadosDoSistema({ DATA_NASCIMENTO: '1966-12-10' }, null, '2026-12-10')[0]?.valor,
      ).toBe(60);
      expect(derivadosDoSistema({ DATA_NASCIMENTO: nascimento }, null, '2026-12-10')).toEqual([]);
    },
  );

  it('a idade é a de anos completos na data de referência, não na de hoje', () => {
    const naVespera = derivadosDoSistema({ DATA_NASCIMENTO: '1984-03-17' }, '2026-03-16');
    const noAniversario = derivadosDoSistema({ DATA_NASCIMENTO: '1984-03-17' }, '2026-03-17');

    expect(naVespera).toEqual([{ dadoCodigo: 'FAIXA_ETARIA', valor: 41, exibicao: '41 anos' }]);
    expect(noAniversario[0]?.valor).toBe(42);
  });

  it('sem data de referência, a idade não é calculada', () => {
    expect(derivadosDoSistema({ DATA_NASCIMENTO: '1984-03-17' }, null)).toEqual([]);
  });

  it('a UF e o município vêm da cidade do endereço residencial; sem cidade, nada', () => {
    expect(
      derivadosDoSistema({ ENDERECO_RESIDENCIAL: { cep: '68507590', cidade: MARABA } }, null),
    ).toEqual([
      { dadoCodigo: 'UF_RESIDENCIA', valor: 'PA', exibicao: 'PA' },
      { dadoCodigo: 'MUNICIPIO_RESIDENCIA', valor: '1504208', exibicao: 'Marabá (PA)' },
    ]);
    expect(
      derivadosDoSistema({ ENDERECO_RESIDENCIAL: { cep: '68507590', cidade: null } }, null),
    ).toEqual([]);
  });
});

describe('anos completos', () => {
  it.each([
    ['2027-03-09', 17],
    ['2027-03-10', 18],
    ['2027-03-11', 18],
  ])('conta o aniversário em %s', (referencia, esperado) => {
    expect(idadeEmAnos('2009-03-10', referencia)).toBe(esperado);
  });

  it.each([
    ['2027-02-27', 18],
    ['2027-02-28', 19],
    ['2027-03-01', 19],
    ['2028-02-29', 20],
  ])('ajusta 29 de fevereiro em %s', (referencia, esperado) => {
    expect(idadeEmAnos('2008-02-29', referencia)).toBe(esperado);
  });
});

describe('nascimento posterior à data de referência', () => {
  it.each([
    ['2027-03-10', '2027-03-10', 0],
    ['2027-03-11', '2027-03-10', -1],
    ['2028-03-10', '2027-03-10', -1],
    ['2028-03-11', '2027-03-10', -2],
    ['2028-02-29', '2027-02-28', -1],
    ['2028-02-29', '2027-02-27', -2],
  ])('o de %s na referência %s conta %i ano', (nascimento, referencia, anos) => {
    expect(anosCompletos(nascimento, referencia)).toBe(anos);
  });

  it('não dá idade à pessoa candidata', () => {
    expect(idadeEmAnos('2027-03-11', '2027-03-10')).toBeNull();
    expect(derivadosDoSistema({ DATA_NASCIMENTO: '2027-03-11' }, '2027-03-10')).toEqual([]);
  });
});
