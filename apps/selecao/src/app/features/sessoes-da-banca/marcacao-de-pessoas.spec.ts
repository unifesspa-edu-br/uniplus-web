import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { EstadoDaAgenda } from './estado-da-agenda';
import {
  MarcacaoDePessoas,
  PARTICIPANTES_POR_PEDIDO,
  mesmasPessoas,
  participanteDoPedido,
  type PessoaMarcada,
} from './marcacao-de-pessoas';

const escopo = signal('banca-1');

function pessoa(indice: number): PessoaMarcada {
  return { convocacaoId: `v${indice}`, chamadaId: 'c1', numeroInscricao: `${indice}` };
}

describe('comparação das pessoas marcadas', () => {
  it('compara as convocações sem depender da ordem ou dos demais dados', () => {
    expect(
      mesmasPessoas([pessoa(1), pessoa(2)], [pessoa(2), { ...pessoa(1), chamadaId: 'c2' }]),
    ).toBe(true);
    expect(mesmasPessoas([pessoa(1)], [pessoa(1), pessoa(2)])).toBe(false);
    expect(mesmasPessoas([pessoa(1)], [pessoa(2)])).toBe(false);
    expect(mesmasPessoas([], [])).toBe(true);
  });
});

describe('marcação de pessoas', () => {
  let marcacao: MarcacaoDePessoas;

  beforeEach(() => {
    escopo.set('banca-1');
    TestBed.configureTestingModule({
      providers: [MarcacaoDePessoas, { provide: EstadoDaAgenda, useValue: { escopo } }],
    });
    marcacao = TestBed.inject(MarcacaoDePessoas);
  });

  it('marca e desmarca pela convocação', () => {
    marcacao.alternar(pessoa(1));
    expect(marcacao.marcada('v1')).toBe(true);

    marcacao.alternar(pessoa(1));
    expect(marcacao.pessoas()).toEqual([]);
  });

  it('não passa do limite de pessoas por pedido', () => {
    for (let indice = 0; indice <= PARTICIPANTES_POR_PEDIDO; indice++) {
      marcacao.alternar(pessoa(indice));
    }

    expect(marcacao.pessoas()).toHaveLength(100);
    expect(marcacao.cheia()).toBe(true);
    marcacao.alternar(pessoa(0));
    expect(marcacao.marcada('v0')).toBe(false);
    expect(marcacao.pessoas()).toHaveLength(99);
  });

  it('acaba quando a banca ou a chamada em vista muda', () => {
    marcacao.alternar(pessoa(1));

    escopo.set('banca-2');

    expect(marcacao.pessoas()).toEqual([]);
  });

  it('só cita a participação anterior de quem já tem sessão', () => {
    const movida = { ...pessoa(2), participacaoAnteriorId: 'x2', sessaoDeOrigemId: 's1' };

    expect([participanteDoPedido(pessoa(1)), participanteDoPedido(movida)]).toEqual([
      { convocacaoId: 'v1', participacaoAnteriorId: null },
      { convocacaoId: 'v2', participacaoAnteriorId: 'x2' },
    ]);
  });
});
