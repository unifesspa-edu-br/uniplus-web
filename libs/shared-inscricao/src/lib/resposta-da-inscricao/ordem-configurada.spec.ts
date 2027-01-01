import { describe, expect, it } from 'vitest';

import { naOrdemConfigurada } from './ordem-configurada';

describe('naOrdemConfigurada', () => {
  it('intercala perguntas e grupos pela ordem configurada', () => {
    const perguntas = [
      { ordem: 0, nome: 'pergunta 0' },
      { ordem: 3, nome: 'pergunta 3' },
    ];
    const grupos = [
      { ordem: 1, nome: 'grupo 1' },
      { ordem: 2, nome: 'grupo 2' },
    ];

    expect(naOrdemConfigurada(perguntas, grupos).map((entrada) => entrada.nome)).toEqual([
      'pergunta 0',
      'grupo 1',
      'grupo 2',
      'pergunta 3',
    ]);
  });

  it('no empate, põe a pergunta antes do grupo', () => {
    const perguntas = [{ ordem: 1, nome: 'pergunta' }];
    const grupos = [{ ordem: 1, nome: 'grupo' }];

    expect(naOrdemConfigurada(perguntas, grupos).map((entrada) => entrada.nome)).toEqual([
      'pergunta',
      'grupo',
    ]);
  });
});
