import { describe, expect, it } from 'vitest';

import { prazoNaLista } from './prazo-na-lista';
import { IDENTIFICACAO, PRAZO_TERMINADO, naLista, naListaComRecurso } from './recurso.testing';

const { processoSeletivoId, prazoDeRecursoId } = IDENTIFICACAO;
const CAMINHO = ['/inscricao', processoSeletivoId, 'recursos', prazoDeRecursoId];

describe('prazoNaLista', () => {
  it.each([
    ['pode apresentar', naLista(), [['Apresentar recurso', CAMINHO]]],
    [
      'pode alterar',
      naListaComRecurso(2),
      [
        ['Alterar recurso', CAMINHO],
        ['Ver comprovante', [...CAMINHO, 'versoes', 2]],
      ],
    ],
    [
      'enviou e o prazo terminou',
      naListaComRecurso(2, PRAZO_TERMINADO),
      [['Ver recurso', CAMINHO]],
    ],
    ['não enviou e o prazo terminou', naLista(PRAZO_TERMINADO), []],
  ])('%s: oferece só o que a API permite', (_, recurso, esperadas) => {
    const { acoes } = prazoNaLista(processoSeletivoId, recurso);

    expect(acoes.map((a) => [a.texto, a.caminho])).toEqual(esperadas);
  });

  it('diz o prazo, as decisões e a versão enviada por extenso', () => {
    expect(prazoNaLista(processoSeletivoId, naListaComRecurso(2))).toMatchObject({
      resultado: 'Resultado da classificação',
      fimDoPrazo: 'até as 23h59 de 28/01/2027 (horário de Belém)',
      decisoes: ['Classificação (Resultado Final)'],
      enviado: 'Versão 2, enviada em 27/01/2027, 11:05, horário de Belém',
      impedimento: null,
    });
  });
});
