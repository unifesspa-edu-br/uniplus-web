import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';

import { edicoesNaoSalvas } from './edicoes-nao-salvas';
import { AvaliacaoDaInscricaoEstado, ESPERA_DA_CONSULTA_MS } from './avaliacao-da-inscricao.estado';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { FORMULARIO_DE_INSCRICAO_MOCK } from './inscricao-do-candidato.testing';
import {
  CenarioDaInscricao,
  DIREITO,
  MEDICINA,
  inscricao,
} from './inscricao-do-candidato.page.testing';

describe('avaliação após releitura com edições pendentes', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.ofertas = [DIREITO, MEDICINA];
    cenario.servico.formularios = [
      { ...FORMULARIO_DE_INSCRICAO_MOCK, dependenciasDaAvaliacao: { dados: ['NOME'], grupos: [] } },
    ];
    cenario.servico.inscricao = inscricao({
      respostas: { NOME: 'Gravado' },
      ofertaCursoId: DIREITO.id,
    });
  });
  afterEach(() => cenario.encerrar());

  it.each(['resposta', 'curso', 'nenhuma'] as const)(
    'reavalia conforme a edição restaurada: %s',
    async (tipo) => {
      await cenario.abrir();
      const leitura = cenario.fixture.debugElement.injector.get(LeituraDaInscricao);
      const avaliacao = cenario.fixture.debugElement.injector.get(AvaliacaoDaInscricaoEstado);
      const base = leitura.carregada();
      if (!base) throw new Error('Inscrição não carregada');
      const edicoes = edicoesNaoSalvas(base, {
        simulacao: {
          ...base.inicial,
          respostas: {
            ...base.inicial.respostas,
            NOME: tipo === 'resposta' ? 'Restaurado' : 'Gravado',
          },
        },
        termosAceitos: new Map(),
        ofertas: {
          ofertaCursoId: tipo === 'curso' ? MEDICINA.id : DIREITO.id,
          ofertaCursoSegundaOpcaoId: null,
        },
      });
      leitura.recarregar(edicoes);
      await cenario.atenderOFormulario();
      expect(avaliacao.naTela()?.calculando).toBe(tipo !== 'nenhuma');
      await vi.advanceTimersByTimeAsync(ESPERA_DA_CONSULTA_MS);
      if (tipo === 'nenhuma') expect(cenario.servico.avaliacoes).toHaveLength(0);
      else
        expect(cenario.servico.avaliacoes.at(-1)).toEqual(
          expect.objectContaining({
            respostas: expect.objectContaining({
              NOME: tipo === 'resposta' ? 'Restaurado' : 'Gravado',
            }),
            ofertaCursoId: tipo === 'curso' ? MEDICINA.id : DIREITO.id,
          }),
        );
    },
  );
});
