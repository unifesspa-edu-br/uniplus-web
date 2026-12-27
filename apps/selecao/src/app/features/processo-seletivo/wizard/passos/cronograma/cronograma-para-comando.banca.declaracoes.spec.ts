import { describe, expect, it } from 'vitest';

import {
  ITENS_DE_CONFERENCIA,
  MODALIDADES_DA_CONVOCACAO,
  bancaDaEtapaDoServidor,
  bancaDoServidor,
} from '../../shared/bancas-do-servidor.testing';
import { etapaDoServidor, faseDoServidor } from '../../shared/cronograma-do-servidor.testing';
import { hidratarDraft } from '../../shared/hidratacao';
import { DRAFT, dtoComCronograma } from '../../shared/hidratacao.testing';
import { bancaDaEtapaDe, bancaRequeridaDe } from '../../shared/hidratacao/hidratacao-das-bancas';
import { comoComandoDeEtapa, comoComandoDeFase } from './cronograma-para-comando';

const declaracoes = {
  modalidadesDaConvocacao: MODALIDADES_DA_CONVOCACAO,
  limiteDeCadastrosPorAvaliador: 12,
  formaDeAtribuicaoAosAvaliadores: 'MANUAL',
  formaDaSessao: { forma: 'PRESENCIAL', local: 'Sala A' },
  declaracaoDeParticipacao: { liberacao: { data: '2026-05-01T12:00:00Z' } },
  impedeQuemAvaliouDeJulgarORecurso: true,
  criterioDeAtribuicaoDoRecurso: 'SOMENTE_OUTRO_AVALIADOR',
  presidenciaPodeRedesignarAnalise: true,
  presidenciaPodeRedesignarRecurso: false,
  bancaQueJulgaORecurso: 'OUTRA_BANCA_DA_ANALISE',
  itensDeConferencia: ITENS_DE_CONFERENCIA,
};

const regra = {
  modo: 'ATO_INDIVIDUAL',
  integrantes: null,
  faixaDeIntegrantes: { minimo: 3, maximo: 7 },
  temVicePresidente: true,
  suplentes: 2,
  quorum: null,
  criterio: null,
  desempate: null,
  encerramento: null,
  semUnanimidade: null,
};

const casos = [
  ['modalidades da convocação', { modalidadesDaConvocacao: declaracoes.modalidadesDaConvocacao }],
  ['limite de cadastros por avaliador', { limiteDeCadastrosPorAvaliador: 12 }],
  ['forma de atribuição aos avaliadores', { formaDeAtribuicaoAosAvaliadores: 'MANUAL' }],
  ['forma da sessão', { formaDaSessao: declaracoes.formaDaSessao }],
  [
    'declaração de participação',
    { declaracaoDeParticipacao: declaracoes.declaracaoDeParticipacao },
  ],
  ['impedimento de julgamento do recurso', { impedeQuemAvaliouDeJulgarORecurso: true }],
  ['quem recebe o recurso', { criterioDeAtribuicaoDoRecurso: 'SOMENTE_OUTRO_AVALIADOR' }],
  ['redesignação da análise', { presidenciaPodeRedesignarAnalise: true }],
  ['redesignação do recurso negada', { presidenciaPodeRedesignarRecurso: false }],
  ['banca que julga o recurso', { bancaQueJulgaORecurso: 'OUTRA_BANCA_DA_ANALISE' }],
  ['itens de conferência', { itensDeConferencia: declaracoes.itensDeConferencia }],
  [
    'regra de deliberação',
    {
      regraDeDeliberacao: { faixaDeIntegrantes: regra.faixaDeIntegrantes, temVicePresidente: true },
    },
  ],
] as const;

const casosDeEnvio = casos.map(([nome, esperado]) =>
  nome === 'regra de deliberação'
    ? ([nome, { regraDeDeliberacao: { ...regra, integrantes: null } }] as const)
    : ([nome, esperado] as const),
);

const cronograma = hidratarDraft(
  DRAFT,
  dtoComCronograma({
    cronogramaFases: [faseDoServidor({ bancasRequeridas: [bancaDoServidor()] })],
    etapas: [etapaDoServidor({ bancas: [bancaDaEtapaDoServidor()] })],
  }),
).cronograma;

describe('declarações lidas da banca da fase', () => {
  it.each(casos)('lê %s', (_nome, esperado) => {
    expect(bancaRequeridaDe(bancaDoServidor())).toMatchObject(esperado);
  });
});

describe('declarações lidas da banca da etapa', () => {
  it.each(casos)('lê %s', (_nome, esperado) => {
    expect(bancaDaEtapaDe(bancaDaEtapaDoServidor())).toMatchObject(esperado);
  });
});

describe('declarações enviadas da banca da fase', () => {
  it.each(casosDeEnvio)('reenvia %s', (_nome, esperado) => {
    expect(comoComandoDeFase(cronograma.fases[0]).bancasRequeridas?.[0]).toMatchObject(esperado);
  });

  it('reenvia a banca inteira ao gravar sem alterar', () => {
    expect(comoComandoDeFase(cronograma.fases[0]).bancasRequeridas?.[0]).toEqual({
      id: 'snapshot-banca',
      tipoBancaId: 'tipo-banca-1',
      categoriasDocumentoIds: ['categoria-renda'],
      consequenciaDaAusencia: null,
      regraDeDeliberacao: regra,
      ...declaracoes,
    });
  });
});

describe('declarações enviadas da banca da etapa', () => {
  it.each(casosDeEnvio)('reenvia %s', (_nome, esperado) => {
    expect(comoComandoDeEtapa(cronograma.etapas[0]).bancas?.[0]).toMatchObject(esperado);
  });

  it('reenvia a banca inteira ao gravar sem alterar', () => {
    expect(comoComandoDeEtapa(cronograma.etapas[0]).bancas?.[0]).toEqual({
      id: 'snapshot-banca',
      tipoBancaId: 'tipo-banca-1',
      consequenciaDaAusencia: null,
      regraDeDeliberacao: regra,
      ...declaracoes,
    });
  });
});

it('devolve à API o código que a tela ainda não conhece', () => {
  const lida = bancaRequeridaDe(
    bancaDoServidor({
      criterioDeAtribuicaoDoRecurso: 'CODIGO_NOVO',
      bancaQueJulgaORecurso: 'OUTRO_CODIGO_NOVO',
    }),
  );
  const [fase] = cronograma.fases;
  const [enviada] = comoComandoDeFase({ ...fase, bancasRequeridas: [lida] }).bancasRequeridas ?? [];
  expect(enviada).toMatchObject({
    criterioDeAtribuicaoDoRecurso: 'CODIGO_NOVO',
    bancaQueJulgaORecurso: 'OUTRO_CODIGO_NOVO',
  });
});
