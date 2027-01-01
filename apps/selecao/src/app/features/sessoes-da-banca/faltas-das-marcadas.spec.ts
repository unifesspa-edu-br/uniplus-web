import type { RecusaDoComando } from '@uniplus/shared-core/http';
import type { PresencaNaSessaoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  motivosParaRegistrarFaltas,
  pedidoDeFaltas,
  recusasDasFaltas,
} from './faltas-das-marcadas';
import type { PessoaMarcada } from './marcacao-de-pessoas';
import { RESUMO } from './sessoes-da-banca.testing';

function pessoa(id: string, sessao = 's1'): PessoaMarcada {
  return {
    convocacaoId: id,
    chamadaId: 'c1',
    numeroInscricao: id,
    participacaoAnteriorId: `p${id}`,
    sessaoDeOrigemId: sessao,
    sessaoDeOrigem: {
      versaoDaSessao: 2,
      inicio: 'i',
      termino: 't',
      presenca: null,
      frequenciaDisponivel: true,
      registrarFalta: { permitida: true },
      motivoParaPassarOuRemarcar: null,
    },
  };
}

const chamadas = RESUMO.chamadas.map((chamada) => ({
  ...chamada,
  motivosDaFalta: [{ id: 'm', codigo: 'M', descricao: 'Motivo' }],
}));

describe('faltas das pessoas marcadas', () => {
  it('pede marcação antes de qualquer outra conferência', () => {
    expect(motivosParaRegistrarFaltas([], undefined)).toEqual(['Marque as pessoas que faltaram.']);
  });

  it('reúne impedimentos independentes sem repetir mensagens', () => {
    const base = pessoa('1');
    const origem = base.sessaoDeOrigem;
    if (!origem) throw new Error('Sessão ausente.');
    const comPresenca: PessoaMarcada = {
      ...base,
      sessaoDeOrigem: {
        ...origem,
        presenca: {
          situacao: {
            codigo: 'PRESENTE' as PresencaNaSessaoDto['situacao']['codigo'],
            rotulo: 'Presente',
          },
          registradaEm: '2027-01-01T00:00:00Z',
          corrigida: false,
        },
        registrarFalta: { permitida: false, motivo: 'Ainda não pode.' },
      },
    };
    const semSessao = { convocacaoId: '2', chamadaId: 'c2', numeroInscricao: '2' };
    expect(motivosParaRegistrarFaltas([semSessao, comPresenca, comPresenca], undefined)).toEqual([
      'Marque só pessoas da mesma chamada.',
      'Há pessoa marcada sem sessão.',
      'Há pessoa marcada com presença ou falta já registrada. Para corrigir, use Registrar presença na sessão.',
      'Ainda não pode.',
    ]);
  });

  it('confere os motivos da chamada e aceita pessoas disponíveis', () => {
    expect(motivosParaRegistrarFaltas([pessoa('1')], undefined)).toEqual([
      'Não foi possível ler os motivos de falta.',
    ]);
    expect(motivosParaRegistrarFaltas([pessoa('1')], RESUMO.chamadas)).toEqual([
      'O edital desta chamada não declara motivos de falta.',
    ]);
    expect(motivosParaRegistrarFaltas([pessoa('1')], chamadas)).toEqual([]);
  });

  it('impede a falta quando a ação não foi permitida ou não veio na sessão', () => {
    const base = pessoa('1');
    if (!base.sessaoDeOrigem) throw new Error('Sessão ausente.');
    for (const registrarFalta of [undefined, { permitida: false }]) {
      const marcada = { ...base, sessaoDeOrigem: { ...base.sessaoDeOrigem, registrarFalta } };
      expect(motivosParaRegistrarFaltas([marcada], chamadas)).toContain(
        'Não é possível registrar falta em uma das sessões marcadas.',
      );
    }
  });

  it('impede a falta sem frequência disponível e não repete o motivo', () => {
    const base = pessoa('1');
    if (!base.sessaoDeOrigem) throw new Error('Sessão ausente.');
    const marcada = {
      ...base,
      sessaoDeOrigem: { ...base.sessaoDeOrigem, frequenciaDisponivel: false },
    };
    expect(motivosParaRegistrarFaltas([marcada, marcada], chamadas)).toEqual([
      'Não é possível registrar falta em uma das sessões marcadas.',
    ]);
  });

  it('agrupa por sessão e preserva a ordem das marcações', () => {
    expect(pedidoDeFaltas([pessoa('1', 's2'), pessoa('2'), pessoa('3', 's2')], 'm')).toEqual({
      sessoes: [
        {
          sessaoId: 's2',
          versaoDaSessao: 2,
          registros: [
            { participacaoId: 'p1', situacao: 'FALTA', motivoId: 'm' },
            { participacaoId: 'p3', situacao: 'FALTA', motivoId: 'm' },
          ],
        },
        {
          sessaoId: 's1',
          versaoDaSessao: 2,
          registros: [{ participacaoId: 'p2', situacao: 'FALTA', motivoId: 'm' }],
        },
      ],
    });
  });

  it('distribui as causas pelo motivo, pessoa e sessão do pedido', () => {
    const pedido = pedidoDeFaltas([pessoa('1'), pessoa('2'), pessoa('3', 's2')], 'm');
    const errors = [
      { field: 'sessoes[0].registros[0].motivoId', code: 'a', message: 'Motivo recusado.' },
      { field: 'sessoes[1].registros[0].motivoId', code: 'a', message: 'Motivo recusado.' },
      { field: 'sessoes[0].registros[1]', code: 'b', message: 'Pessoa recusada.' },
      { field: 'sessoes[0].registros[1].situacao', code: 'c', message: 'Situação recusada.' },
      {
        field: 'sessoes[0].registros[1].participacaoId',
        code: 'c',
        message: 'Participação recusada.',
      },
      { field: 'sessoes[0].versaoDaSessao', code: 'd', message: 'Sessão mudou.' },
      { field: 'sessoes[1]', code: 'e', message: 'Sessão recusada.' },
    ];
    const recusa: RecusaDoComando = {
      incerta: false,
      problema: { type: '', title: '', status: 422, code: 'x', traceId: '', errors },
    };
    const resultado = recusasDasFaltas(recusa, pedido);
    expect(resultado.motivo).toEqual(['Motivo recusado.']);
    expect([...resultado.porPessoa]).toEqual([
      ['p2', ['Pessoa recusada.', 'Situação recusada.', 'Participação recusada.', 'Sessão mudou.']],
      ['p1', ['Sessão mudou.']],
      ['p3', ['Sessão recusada.']],
    ]);
  });
});
