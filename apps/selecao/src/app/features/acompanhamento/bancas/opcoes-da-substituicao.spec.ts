import { describe, expect, it } from 'vitest';
import {
  EstadoDaDesignacaoNaBancaCodigo,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
} from '@uniplus/shared-data/selecao';

import { PRESIDENCIA, VICE, composicao, designacao } from './bancas.testing';
import { opcoesDeQuemSeSubstitui, opcoesDeQuemSubstitui } from './opcoes-da-substituicao';

const SUPLENTE = {
  titularidade: { codigo: TitularidadeNaBancaCodigo.SUPLENTE, rotulo: 'Suplente' },
  funcao: { codigo: FuncaoNaBancaCodigo.INTEGRANTE, rotulo: 'Integrante' },
} as const;

const REVOGADA = {
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.REVOGADA, rotulo: 'Revogada' },
} as const;

const EM_MONTAGEM = {
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
} as const;

const COMPOSICAO = composicao([
  designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
  designacao({ designacaoId: 'b', nome: 'Caio Teste', ...VICE }),
  designacao({ designacaoId: 'c', nome: 'Dara Teste', ...SUPLENTE }),
  designacao({ designacaoId: 'd', nome: 'Edu Teste', ...SUPLENTE, ...REVOGADA }),
  designacao({ designacaoId: 'e', nome: 'Fabi Teste', ...SUPLENTE, ...EM_MONTAGEM }),
]);

describe('opcoesDeQuemSeSubstitui', () => {
  it('oferece as pessoas titulares com designação confirmada, com a função na descrição', () => {
    expect(opcoesDeQuemSeSubstitui(COMPOSICAO)).toEqual([
      { value: 'a', label: 'Betina Teste (Presidência, Titular)' },
      { value: 'b', label: 'Caio Teste (Vice-presidência, Titular)' },
    ]);
  });
});

describe('opcoesDeQuemSubstitui', () => {
  it('oferece a vice-presidência e as pessoas suplentes confirmadas, sem revogadas nem em montagem', () => {
    expect(opcoesDeQuemSubstitui(COMPOSICAO).map((opcao) => opcao.value)).toEqual(['b', 'c']);
  });
});
