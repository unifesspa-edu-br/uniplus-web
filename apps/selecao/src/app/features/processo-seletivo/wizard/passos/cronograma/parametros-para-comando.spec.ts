import {
  EfeitoSuspensivoCodigo,
  GuardaDaVagaCodigo,
  QuemPodeRecorrerCodigo,
  UnidadePrazoCodigo as U,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  PARAMETROS_EM_BRANCO,
  type ParametrosDoRecurso,
} from '../../shared/configuracao-do-recurso/parametros-do-recurso';
import { parametrosParaComando } from './cronograma-para-comando';

/** Os parâmetros que o pedido exige, já preenchidos; cada teste muda só o que quer provar. */
const PREENCHIDOS: ParametrosDoRecurso = {
  ...PARAMETROS_EM_BRANCO,
  prazoValor: '2',
  prazoUnidade: U.DIAS_UTEIS,
  admiteInstanciaSuperior: false,
  efeitoSuspensivo: EfeitoSuspensivoCodigo.SEM_EFEITO_SUSPENSIVO,
  quemPodeRecorrer: QuemPodeRecorrerCodigo.TODOS_OS_PARTICIPANTES_DO_ATO,
};

const comParametros = (parcial: Partial<ParametrosDoRecurso>) =>
  parametrosParaComando({ ...PREENCHIDOS, ...parcial });

describe('parametrosParaComando: prazo de interposição', () => {
  it('envia o formulário indicado ou nulo quando não foi indicado', () => {
    expect(comParametros({ formularioCodigo: 'RECURSO_NOTAS' }).formularioCodigo).toBe(
      'RECURSO_NOTAS',
    );
    expect(comParametros({ formularioCodigo: '' }).formularioCodigo).toBe(null);
  });
  it.each([
    ['zero', '0', U.HORAS, 0],
    ['fração em dias úteis', '1,5', U.DIAS_UTEIS, 1.5],
    ['em dias corridos lido', '2', U.DIAS, 2],
    ['válido', '2', U.DIAS_UTEIS, 2],
  ] as const)('%s: envia o valor e a unidade como estão', (_nome, valor, unidade, enviado) => {
    expect(comParametros({ prazoValor: valor, prazoUnidade: unidade })).toMatchObject({
      prazoValor: enviado,
      prazoUnidade: unidade,
    });
  });

  it.each([
    ['vazio', '', U.HORAS],
    ['negativo, que não é número', '-1', U.HORAS],
    ['texto que não é número', 'dois', U.HORAS],
    ['sem unidade', '3', ''],
  ] as const)(
    '%s: interrompe a montagem, porque o pedido exige prazo e unidade e a tela os cobra antes',
    (_nome, valor, unidade) => {
      expect(() => comParametros({ prazoValor: valor, prazoUnidade: unidade })).toThrow(
        'O pedido só é montado depois de preencher',
      );
    },
  );

  it('não troca o prazo em branco por zero', () => {
    expect(() => comParametros({ prazoValor: '' })).toThrow('o prazo do recurso');
  });

  it('envia com mais de quatro casas decimais como está, para a API dar o código do validador', () => {
    expect(comParametros({ prazoValor: '1,23456' }).prazoValor).toBe(1.23456);
  });
});

interface CasoDeSegundaInstancia {
  readonly nome: string;
  readonly admite: boolean;
  readonly valor: string;
  readonly unidade: ParametrosDoRecurso['prazoSegundaInstanciaUnidade'];
  readonly enviado: { readonly valor: number | null; readonly unidade: string | null };
}

describe('parametrosParaComando: instância superior e prazo da 2ª instância', () => {
  const caso = (
    nome: string,
    admite: boolean,
    prazo: readonly [string, ParametrosDoRecurso['prazoSegundaInstanciaUnidade']],
    enviado: CasoDeSegundaInstancia['enviado'],
  ): CasoDeSegundaInstancia => ({ nome, admite, valor: prazo[0], unidade: prazo[1], enviado });

  const casos: readonly CasoDeSegundaInstancia[] = [
    caso('Não, sem prazo', false, ['', ''], { valor: null, unidade: null }),
    caso('Sim, sem prazo', true, ['', ''], { valor: null, unidade: null }),
    caso('Sim, só a unidade', true, ['', U.HORAS], { valor: null, unidade: U.HORAS }),
    caso('Sim, só o valor', true, ['3', ''], { valor: 3, unidade: null }),
    caso('Sim, valor zero', true, ['0', U.DIAS_UTEIS], { valor: 0, unidade: U.DIAS_UTEIS }),
    caso('Sim, par completo', true, ['3', U.DIAS_UTEIS], { valor: 3, unidade: U.DIAS_UTEIS }),
    caso('Não, par completo lido', false, ['3', U.DIAS_UTEIS], { valor: 3, unidade: U.DIAS_UTEIS }),
    caso('Não, só o valor lido', false, ['3', ''], { valor: 3, unidade: null }),
    caso('Não, só a unidade lida', false, ['', U.HORAS], { valor: null, unidade: U.HORAS }),
  ];

  it.each(casos)(
    '$nome: os dois campos vão sempre, com nulo no vazio',
    ({ admite, valor, unidade, enviado }) => {
      expect(
        comParametros({
          admiteInstanciaSuperior: admite,
          prazoSegundaInstanciaValor: valor,
          prazoSegundaInstanciaUnidade: unidade,
        }),
      ).toMatchObject({
        admiteInstanciaSuperior: admite,
        prazoSegundaInstanciaValor: enviado.valor,
        prazoSegundaInstanciaUnidade: enviado.unidade,
      });
    },
  );
});

describe('parametrosParaComando: efeito suspensivo e guarda da vaga', () => {
  it('efeito vazio interrompe a montagem: o pedido o exige e a tela o cobra antes', () => {
    expect(() => comParametros({ efeitoSuspensivo: '' })).toThrow('o efeito suspensivo do recurso');
  });

  it('efeito e guarda do vocabulário vão pelo código', () => {
    expect(
      comParametros({
        efeitoSuspensivo: EfeitoSuspensivoCodigo.SEM_EFEITO_SUSPENSIVO,
        guardaDaVaga: GuardaDaVagaCodigo.ATE_O_RESULTADO_DEFINITIVO,
      }),
    ).toMatchObject({
      efeitoSuspensivo: 'SEM_EFEITO_SUSPENSIVO',
      guardaDaVaga: 'ATE_O_RESULTADO_DEFINITIVO',
    });
  });

  it('guarda vazia vai nula, e a API grava o padrão', () => {
    expect(comParametros({ guardaDaVaga: '' }).guardaDaVaga).toBeNull();
  });

  it('"não guarda" lida com instância superior vai como está, e a API recusa', () => {
    expect(
      comParametros({ admiteInstanciaSuperior: true, guardaDaVaga: GuardaDaVagaCodigo.NAO_GUARDA }),
    ).toMatchObject({ admiteInstanciaSuperior: true, guardaDaVaga: 'NAO_GUARDA' });
  });

  it('quem pode recorrer vazio segue ausente para a API conferir', () => {
    expect(comParametros({ quemPodeRecorrer: '' })).toEqual({
      prazoValor: 2,
      prazoUnidade: 'DIAS_UTEIS',
      admiteInstanciaSuperior: false,
      efeitoSuspensivo: 'SEM_EFEITO_SUSPENSIVO',
      quemPodeRecorrer: undefined,
      formularioCodigo: null,
      prazoSegundaInstanciaValor: null,
      prazoSegundaInstanciaUnidade: null,
      guardaDaVaga: null,
    });
  });

  it('quem pode recorrer vai pelo código do vocabulário', () => {
    const escolhido = QuemPodeRecorrerCodigo.SO_QUEM_TEVE_RESULTADO_DESFAVORAVEL;

    expect(comParametros({ quemPodeRecorrer: escolhido })).toEqual({
      prazoValor: 2,
      prazoUnidade: 'DIAS_UTEIS',
      admiteInstanciaSuperior: false,
      efeitoSuspensivo: 'SEM_EFEITO_SUSPENSIVO',
      quemPodeRecorrer: 'SO_QUEM_TEVE_RESULTADO_DESFAVORAVEL',
      formularioCodigo: null,
      prazoSegundaInstanciaValor: null,
      prazoSegundaInstanciaUnidade: null,
      guardaDaVaga: null,
    });
  });

  it('a unidade do prazo vai pelo código do vocabulário', () => {
    expect(comParametros({ prazoUnidade: U.HORAS }).prazoUnidade).toBe('HORAS');
  });
});
