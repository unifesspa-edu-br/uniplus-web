import { describe, expect, it } from 'vitest';

import {
  rotuloDoTipoDeRestricao,
  SEM_TIPOS_DE_RESTRICAO,
  tiposOferecidosAoCampo,
} from './tipos-de-restricao';
import { FAIXA, PERMITIDAS, TIPOS_DE_RESTRICAO_DA_API } from './tipos-de-restricao.testing';

describe('tipos de restrição que a API oferece', () => {
  it('dá a lista do tipo de campo, e vazio para o tipo que a API não conhece', () => {
    expect(tiposOferecidosAoCampo(TIPOS_DE_RESTRICAO_DA_API, 'NUMERO')).toEqual([FAIXA]);
    expect(tiposOferecidosAoCampo(TIPOS_DE_RESTRICAO_DA_API, 'ENDERECO')).toEqual([]);
    expect(tiposOferecidosAoCampo(TIPOS_DE_RESTRICAO_DA_API, 'toString')).toEqual([]);
  });

  it('o nome do tipo de restrição é o da API para o tipo do campo', () => {
    expect(rotuloDoTipoDeRestricao(TIPOS_DE_RESTRICAO_DA_API, 'NUMERO', 'FAIXA_NUMERICA')).toEqual({
      estado: 'encontrado',
      rotulo: FAIXA.rotulo,
    });
    expect(
      rotuloDoTipoDeRestricao(TIPOS_DE_RESTRICAO_DA_API, 'ESCOLHA_UNICA', 'OPCOES_PERMITIDAS'),
    ).toEqual({
      estado: 'encontrado',
      rotulo: PERMITIDAS.rotulo,
    });
  });

  it('identifica como ausente o tipo oferecido somente a outro campo', () => {
    expect(rotuloDoTipoDeRestricao(TIPOS_DE_RESTRICAO_DA_API, 'TEXTO', 'FAIXA_NUMERICA')).toEqual({
      estado: 'ausente',
    });
  });

  it('identifica o tipo ausente da lista', () => {
    expect(rotuloDoTipoDeRestricao(SEM_TIPOS_DE_RESTRICAO, 'NUMERO', 'FAIXA_NUMERICA')).toEqual({
      estado: 'ausente',
    });
  });
});
