import { describe, expect, it } from 'vitest';
import { edicoesNaoSalvas, reaplicarEdicoes } from './edicoes-nao-salvas';
import { NAO_PARTICIPAR } from './lista-de-espera';
import { DIREITO, MEDICINA, inscricao } from './inscricao-do-candidato.page.testing';
import type { InscricaoCarregada } from './leitura-da-inscricao';

function carga(indica = true): InscricaoCarregada {
  const base = inscricao({ ofertaCursoId: MEDICINA.id });
  return {
    inscricao: {
      ...base,
      escolhasDeCurso: { ...base.escolhasDeCurso, indicaCursoDaListaDeEspera: indica },
    },
    formularios: [],
    inicial: {},
    ofertas: [MEDICINA, DIREITO],
    numeroDeOpcoes: 2,
  };
}

describe('resposta da lista de espera no conflito', () => {
  it.each([MEDICINA.id, NAO_PARTICIPAR])('reaplica a resposta %s', (resposta) => {
    const antes = carga();
    const edicoes = edicoesNaoSalvas(antes, {
      simulacao: {},
      termosAceitos: new Map(),
      respostaDaLista: resposta,
      ofertas: { ofertaCursoId: MEDICINA.id, ofertaCursoSegundaOpcaoId: null },
    });
    expect(reaplicarEdicoes(edicoes, carga()).respostaDaLista).toBe(resposta);
    expect(reaplicarEdicoes(edicoes, carga(false)).naoReaplicadas).toMatchObject([
      { codigo: 'ofertaCursoListaDeEsperaId' },
    ]);
  });

  it('avisa quando o curso indicado deixou de ser uma opção', () => {
    const edicoes = edicoesNaoSalvas(carga(), {
      simulacao: {},
      termosAceitos: new Map(),
      respostaDaLista: DIREITO.id,
      ofertas: { ofertaCursoId: MEDICINA.id, ofertaCursoSegundaOpcaoId: DIREITO.id },
    });
    const atual = carga();
    const resultado = reaplicarEdicoes(edicoes, { ...atual, ofertas: [MEDICINA] });
    expect(resultado.naoReaplicadas).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: 'ofertaCursoListaDeEsperaId' })]),
    );
  });
});
