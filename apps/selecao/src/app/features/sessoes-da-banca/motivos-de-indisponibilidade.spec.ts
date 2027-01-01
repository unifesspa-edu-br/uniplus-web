import { describe, expect, it } from 'vitest';

import {
  motivoParaAgendar,
  motivoParaAlterar,
  motivoParaIncluir,
} from './motivos-de-indisponibilidade';
import {
  ACOES,
  RESUMO,
  acoesDaSessao,
  sessaoPorVideo,
  sessaoPresencial,
} from './sessoes-da-banca.testing';

const pessoa = (convocacaoId: string, chamadaId: string) => ({
  convocacaoId,
  chamadaId,
  numeroInscricao: `2027000${convocacaoId}`,
});

describe('por que não se agenda', () => {
  it('mostra o impedimento de remarcar em agendar e incluir', () => {
    const marcada = {
      ...pessoa('a', 'c1'),
      sessaoDeOrigem: {
        versaoDaSessao: 1,
        inicio: 'i',
        termino: 't',
        presenca: null,
        frequenciaDisponivel: true,
        registrarFalta: { permitida: true },
        motivoParaPassarOuRemarcar: 'A remarcação não é permitida.',
      },
    };
    expect(motivoParaAgendar([marcada], RESUMO.chamadas)).toBe('A remarcação não é permitida.');
    expect(motivoParaIncluir([marcada], sessaoPresencial({ acoes: ACOES }))).toBe(
      'A remarcação não é permitida.',
    );
  });
  it.each([
    [[pessoa('a', 'c1'), pessoa('b', 'c1')], RESUMO.chamadas, null],
    [[pessoa('a', 'c2')], RESUMO.chamadas, null],
    [[pessoa('a', 'c2'), pessoa('b', 'c2')], RESUMO.chamadas, 'videoconferência'],
    [
      [pessoa('a', 'c1')],
      [{ id: 'c1', numero: 1, primeiroDiaPermitido: '2027-02-03', motivosDaFalta: [] }],
      'não está declarada',
    ],
    [[pessoa('a', 'c1')], undefined, 'ainda não foram carregadas'],
  ])('com %o', (pessoas, chamadas, trecho) => {
    const motivo = motivoParaAgendar(pessoas, chamadas);

    if (trecho === null) expect(motivo).toBeNull();
    else expect(motivo).toContain(trecho);
  });
});

describe('por que as pessoas marcadas não entram na sessão', () => {
  const presencial = sessaoPresencial({ acoes: ACOES });

  it('o que a API não permite vem com o motivo dela', () => {
    const incluirParticipantes = { permitida: false, motivo: 'Texto do servidor.' };
    const sessao = sessaoPresencial({ acoes: acoesDaSessao({ incluirParticipantes }) });

    expect(motivoParaIncluir([pessoa('a', 'c1')], sessao)).toBe('Texto do servidor.');
  });

  it('sem ações, não se inclui', () => {
    expect(motivoParaIncluir([pessoa('a', 'c1')], sessaoPresencial())).not.toBeNull();
  });

  it.each([
    [[], 'Marque antes'],
    [[pessoa('a', 'c2')], 'outra chamada'],
  ])('com %o marcadas', (pessoas, trecho) => {
    expect(motivoParaIncluir(pessoas, presencial)).toContain(trecho);
  });

  it('quem já está na sessão não entra nela de novo', () => {
    const daSessao = { ...pessoa('a', 'c1'), sessaoDeOrigemId: 's1' };

    expect(motivoParaIncluir([daSessao], presencial)).toContain('já está nesta sessão');
  });

  it('na videoconferência, uma pessoa por sessão', () => {
    const sessao = sessaoPorVideo({ acoes: ACOES });
    const duas = [pessoa('a', 'c2'), pessoa('b', 'c2')];

    expect(motivoParaIncluir(duas, sessao)).toContain('videoconferência');
    expect(motivoParaIncluir([duas[0]], sessao)).toBeNull();
  });
});

describe('por que não se altera', () => {
  const semDados = acoesDaSessao({ alterarDados: { permitida: false, motivo: 'Já começou.' } });

  it.each([
    ['presencial', sessaoPresencial],
    ['por videoconferência', sessaoPorVideo],
  ])('na sessão %s vale o que a API diz dos dados', (_forma, sessao) => {
    expect(motivoParaAlterar(sessao({ acoes: ACOES }))).toBeNull();
    expect(motivoParaAlterar(sessao({ acoes: semDados }))).toBe('Já começou.');
    expect(motivoParaAlterar(sessao())).not.toBeNull();
  });
});
