import { describe, expect, it, vi } from 'vitest';

import {
  deslocamentoDoFusoEmMinutos,
  deslocarDia,
  diaDoCalendario,
  diaNoFuso,
  formatarDataBr,
  formatarDataComFuso,
  FUSO_INSTITUCIONAL,
  instanteDaHoraDeParede,
  lerDataIso,
} from './data-br.util';

/**
 * Brasília observou horário de verão até fevereiro de 2019; Belém, só até 1988. Em 01/12/2018, 02:30 UTC
 * ainda era 30/11 em Belém (UTC−3) e já era 01/12 em São Paulo (UTC−2): o único tipo de instante
 * em que os dois fusos discordam do dia civil.
 */
const VIRADA_DO_DIA_NO_VERAO = '2018-12-01T02:30:00Z';

describe('formatarDataBr', () => {
  it.each([
    ['datetime', [], '03/02/2027, 10:22'],
    [
      'datetimeSeconds',
      [
        { type: 'literal', value: ':' },
        { type: 'second', value: '07' },
      ],
      '03/02/2027, 10:22:07',
    ],
  ] as const)(
    'põe a vírgula antes da hora (%s) quando o navegador separa só com espaço',
    (formato, resto, esperado) => {
      // O `format` do Safari, sem a vírgula: é a saída que a tela não pode repetir.
      // `format` é um acessor que devolve uma função, e o tipo do `Intl` o declara como método.
      const prototipo: { format: unknown } = Intl.DateTimeFormat.prototype;
      const doSafari = vi
        .spyOn(prototipo, 'format', 'get')
        .mockReturnValue(() => '03/02/2027 10:22');
      const partes: Intl.DateTimeFormatPart[] = [
        { type: 'day', value: '03' },
        { type: 'literal', value: '/' },
        { type: 'month', value: '02' },
        { type: 'literal', value: '/' },
        { type: 'year', value: '2027' },
        { type: 'literal', value: ' ' },
        { type: 'hour', value: '10' },
        { type: 'literal', value: ':' },
        { type: 'minute', value: '22' },
        ...resto,
      ];
      const doNavegador = vi
        .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
        .mockReturnValue(partes);

      // Instante com fuso escrito: ler a entrada não passa pelo formatador.
      const exibida = formatarDataBr('2027-02-03T13:22:07Z', formato);
      doNavegador.mockRestore();
      doSafari.mockRestore();

      expect(exibida).toBe(esperado);
    },
  );

  it('apresenta data e nome do fuso informado', () => {
    expect(
      formatarDataComFuso('2026-12-20T02:59:00Z', { id: 'America/Belem', nome: 'Belém' }),
    ).toBe('19/12/2026, 23:59, horário de Belém');
  });
  it('conta o dia civil no fuso institucional, e não no de Brasília', () => {
    expect(FUSO_INSTITUCIONAL).toBe('America/Belem');
    expect(formatarDataBr(VIRADA_DO_DIA_NO_VERAO, 'datetime')).toBe('30/11/2018, 23:30');
  });

  it('formata só a hora no fuso institucional', () => {
    expect(formatarDataBr(VIRADA_DO_DIA_NO_VERAO, 'hora')).toBe('23:30');
  });

  it('formata no fuso informado quando o contrato traz outro', () => {
    expect(formatarDataBr(VIRADA_DO_DIA_NO_VERAO, 'datetime', 'America/Sao_Paulo')).toBe(
      '01/12/2018, 00:30',
    );
  });

  it('lê a hora de parede sem zona no mesmo fuso em que formata', () => {
    // 00:30 de 01/12/2018 é o mesmo dia escrito, qualquer que seja o fuso informado.
    expect(formatarDataBr('2018-12-01T00:30', 'datetime', 'America/Sao_Paulo')).toBe(
      '01/12/2018, 00:30',
    );
    expect(formatarDataBr('2018-12-01T00:30', 'datetime')).toBe('01/12/2018, 00:30');
  });

  /**
   * Belém começou o horário de verão à meia-noite de 25/10/1987, e São Paulo à de 04/11/2018: a
   * meia-noite desses dias não existe. Uma data pura convertida em instante cairia no dia
   * anterior — e data de nascimento é data pura.
   */
  it('mostra a data pura como o dia escrito, mesmo quando a meia-noite não existe no fuso', () => {
    expect(formatarDataBr('1987-10-25')).toBe('25/10/1987');
    expect(formatarDataBr('25-10-1987')).toBe('25/10/1987');
    expect(formatarDataBr('2018-11-04', 'short', 'America/Sao_Paulo')).toBe('04/11/2018');
    // Samoa pulou o dia 30/12/2011 inteiro: nenhuma hora dele existiu, e a data continua sendo ela.
    expect(formatarDataBr('2011-12-30', 'short', 'Pacific/Apia')).toBe('30/12/2011');
  });

  it('avança a hora de parede que cai na lacuna do horário de verão', () => {
    // 00:30 de 25/10/1987 não existiu em Belém: o relógio saltou de 00:00 para 01:00.
    expect(formatarDataBr('1987-10-25T00:30', 'datetime')).toBe('25/10/1987, 01:30');
  });

  it('mostra os segundos no formato que os pede', () => {
    expect(formatarDataBr('2026-06-05T15:30:42Z', 'datetimeSeconds')).toBe('05/06/2026, 12:30:42');
  });

  it('devolve texto vazio para entrada vazia ou inválida', () => {
    expect(formatarDataBr(null)).toBe('');
    expect(formatarDataBr('2026-02-29')).toBe('');
    expect(formatarDataBr('não é data')).toBe('');
  });
});

describe('instanteDaHoraDeParede', () => {
  it('converte a hora de parede pelo deslocamento do fuso naquela data', () => {
    const meiaNoiteEMeia = { ano: 2018, mes: 12, dia: 1, hora: 0, minuto: 30, segundo: 0 };

    expect(instanteDaHoraDeParede(meiaNoiteEMeia).toISOString()).toBe('2018-12-01T03:30:00.000Z');
    expect(instanteDaHoraDeParede(meiaNoiteEMeia, 'America/Sao_Paulo').toISOString()).toBe(
      '2018-12-01T02:30:00.000Z',
    );
  });
});

describe('lerDataIso', () => {
  it('ancora a data à meia-noite UTC e recusa data inexistente', () => {
    expect(lerDataIso(' 1987-10-25 ')?.toISOString()).toBe('1987-10-25T00:00:00.000Z');
    expect(lerDataIso('2026-02-29')).toBeNull();
  });
});

describe('deslocamentoDoFusoEmMinutos', () => {
  it('pergunta o deslocamento ao fuso, na data, em vez de fixá-lo', () => {
    const instante = new Date(VIRADA_DO_DIA_NO_VERAO);

    expect(deslocamentoDoFusoEmMinutos(instante)).toBe(-180);
    expect(deslocamentoDoFusoEmMinutos(instante, 'America/Sao_Paulo')).toBe(-120);
  });
});

describe('diaNoFuso', () => {
  it('dá o dia civil do instante no fuso, não em UTC', () => {
    expect(diaNoFuso(new Date(VIRADA_DO_DIA_NO_VERAO))).toBe('2018-11-30');
    expect(diaNoFuso(new Date(VIRADA_DO_DIA_NO_VERAO), 'America/Sao_Paulo')).toBe('2018-12-01');
  });
});

describe('deslocarDia', () => {
  it('soma os anos e depois os dias, como a API', () => {
    expect(deslocarDia('2026-10-11', -120, 0)).toBe('1906-10-11');
    expect(deslocarDia('2026-12-31', 0, 1)).toBe('2027-01-01');
  });

  it('leva o 29 de fevereiro de ano sem ele a 28 antes de somar os dias', () => {
    expect(deslocarDia('2028-02-29', -1, -1)).toBe('2027-02-27');
    expect(deslocarDia('2028-02-29', 1, 0)).toBe('2029-02-28');
  });

  it('recusa o dia que não é do calendário e o resultado fora dos quatro dígitos', () => {
    expect(deslocarDia('2026-02-29', 0, 0)).toBeNull();
    expect(deslocarDia('0001-01-01', 0, -1)).toBeNull();
  });
});

describe('diaDoCalendario', () => {
  it('aceita só o dia exato do contrato, como a API: sem espaços e existente', () => {
    expect(diaDoCalendario('2028-02-29')).toBe('2028-02-29');
    expect(diaDoCalendario(' 2026-10-11 ')).toBeNull();
    expect(diaDoCalendario('2026-02-29')).toBeNull();
    expect(diaDoCalendario('11/10/2026')).toBeNull();
  });
});
