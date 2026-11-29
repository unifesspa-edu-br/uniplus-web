import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
  FormatoTextoCodigo,
  TipoDeCampoCodigo,
  TipoRestricaoValorCodigo,
} from '@uniplus/shared-data/configuracao';

import {
  valorPeloCodigo,
  type CodigoDoFormato,
  type CodigoDoTipoDeCampo,
  type CodigoDoTipoDeRestricao,
} from './codigos-do-contrato';
import { lerRestricao } from './formulario-do-candidato/interpretador/leitura-da-restricao';

type MapaDosTiposDeRestricao = Readonly<Record<CodigoDoTipoDeRestricao, number>>;

describe('códigos do contrato como texto', () => {
  it('cada tipo é a união dos códigos do enum gerado, e o formato do texto está nela', () => {
    expectTypeOf<CodigoDoTipoDeRestricao>().toEqualTypeOf<`${TipoRestricaoValorCodigo}`>();
    expectTypeOf<CodigoDoTipoDeCampo>().toEqualTypeOf<`${TipoDeCampoCodigo}`>();
    expectTypeOf<CodigoDoFormato>().toEqualTypeOf<`${FormatoTextoCodigo}`>();
    expectTypeOf<'FORMATO_TEXTO'>().toExtend<CodigoDoTipoDeRestricao>();
  });

  it('o mapa a que falta um tipo de restrição não é um mapa dos tipos', () => {
    const semFormato = {
      FAIXA_NUMERICA: 1,
      TAMANHO_TEXTO: 1,
      OPCOES_PERMITIDAS: 1,
      OPCOES_DAS_RESPOSTAS: 1,
      MUNICIPIOS_DA_UF: 1,
      FAIXA_DE_DATA: 1,
    } as const;

    expectTypeOf(semFormato).not.toExtend<MapaDosTiposDeRestricao>();
    expectTypeOf({ ...semFormato, FORMATO_TEXTO: 1 } as const).toExtend<MapaDosTiposDeRestricao>();
  });

  it('o formato do texto não é restrição declarada nas regras: vem no item', () => {
    expect(() => lerRestricao({ tipo: 'FORMATO_TEXTO' }, 'r')).toThrow('O tipo da restrição');
  });

  it('o mapa devolve só o que tem, e nada para o código que não conhece', () => {
    const mapa = { A: 1 };

    expect([valorPeloCodigo(mapa, 'A'), valorPeloCodigo(mapa, 'toString')]).toEqual([1, undefined]);
    expect([valorPeloCodigo(mapa, null), valorPeloCodigo(mapa, undefined)]).toEqual([
      undefined,
      undefined,
    ]);
  });
});
