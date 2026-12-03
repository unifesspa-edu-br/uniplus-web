import { describe, expect, it } from 'vitest';

import { confirmacaoDasVagas } from './confirmacao-das-vagas';

describe('Conferência do pedido da lista de espera', () => {
  it.each([
    [true, 'Sim'],
    [false, 'Não'],
  ] as const)('mostra %s como %s', (indicacao, texto) => {
    const confirmacao = confirmacaoDasVagas({
      numeroDeOpcoes: '1',
      indicaCursoDaListaDeEspera: indicacao,
      ofertas: 1,
      vagasInformadas: 10,
      totalPublicado: null,
      totaisPorModalidade: [],
      regraDeDistribuicao: 'Regra',
      regraDeRemanejamento: null,
    });
    expect(confirmacao.itens).toContainEqual({
      rotulo: 'Pede o curso da lista de espera',
      valor: texto,
    });
  });
});
