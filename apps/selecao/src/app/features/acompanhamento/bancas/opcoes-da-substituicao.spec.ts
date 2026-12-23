import { describe, expect, it } from 'vitest';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';

import { BANCA_COM_SUPLENTES, SUPLENTE, composicao, designacao } from './bancas.testing';
import {
  dicaSemQuemSubstitua,
  opcoesDeQuemSeSubstitui,
  opcoesDeQuemSubstitui,
} from './opcoes-da-substituicao';

const REVOGADA = {
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.REVOGADA, rotulo: 'Revogada' },
} as const;

const EM_MONTAGEM = {
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
} as const;

const COMPOSICAO = composicao([
  ...BANCA_COM_SUPLENTES,
  designacao({ designacaoId: 'edu', nome: 'Edu Teste', ...SUPLENTE, ...REVOGADA }),
  designacao({ designacaoId: 'fabi', nome: 'Fabi Teste', ...SUPLENTE, ...EM_MONTAGEM }),
  designacao({ designacaoId: 'gil', nome: 'Gil Teste', ...EM_MONTAGEM }),
]);

const valores = (substituidaId: string) =>
  opcoesDeQuemSubstitui(COMPOSICAO, substituidaId).map((opcao) => opcao.value);

describe('opcoesDeQuemSeSubstitui', () => {
  it('oferece todo titular com designação confirmada, com a função na descrição', () => {
    expect(opcoesDeQuemSeSubstitui(COMPOSICAO)).toEqual([
      { value: 'marlene', label: 'Marlene Teste (Presidência, Titular)' },
      { value: 'diogo', label: 'Diogo Teste (Vice-presidência, Titular)' },
      { value: 'renato', label: 'Renato Teste (Integrante, Titular)' },
    ]);
  });
});

describe('opcoesDeQuemSubstitui', () => {
  it('oferece só o vice para a presidência', () => {
    expect(valores('marlene')).toEqual(['diogo']);
  });

  it.each(['diogo', 'renato'])(
    'oferece só as pessoas suplentes confirmadas no lugar de %s',
    (substituida) => {
      expect(valores(substituida)).toEqual(['isabella', 'sofia']);
    },
  );

  it.each(['', 'isabella', 'gil', 'desconhecida'])(
    'não oferece ninguém sem titular confirmado escolhido: «%s»',
    (substituida) => {
      expect(valores(substituida)).toEqual([]);
    },
  );
});

describe('dicaSemQuemSubstitua', () => {
  const semQuemSubstitua = composicao(
    BANCA_COM_SUPLENTES.filter((item) => ['marlene', 'renato'].includes(item.designacaoId)),
  );

  it.each([
    ['', 'Escolha primeiro quem será substituído.'],
    ['marlene', 'A banca não tem vice com designação confirmada.'],
    [
      'renato',
      'A banca não tem suplente com designação confirmada. Inclua a pessoa como suplente e confirme a composição antes de registrar.',
    ],
  ])('diz por que não há quem escolher com «%s»', (substituida, dica) => {
    expect(dicaSemQuemSubstitua(semQuemSubstitua, substituida)).toBe(dica);
  });

  it('não diz nada quando há quem escolher', () => {
    expect(dicaSemQuemSubstitua(COMPOSICAO, 'renato')).toBe('');
  });
});
