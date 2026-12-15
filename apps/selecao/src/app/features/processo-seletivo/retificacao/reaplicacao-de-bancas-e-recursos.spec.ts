import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';
import { definirModalidadesDaConvocacao } from '../wizard/documento/edicoes/composicao-da-banca.edicao';
import {
  alterarBanca,
  alterarParametrosDoRecursoDaEtapa,
  alterarParametrosDoRecursoDaFase,
  removerBanca,
} from '../wizard/documento/edicoes/bancas.edicao';

const fase = { tipo: 'fase', chave: 'fase' } as const;
const etapa = { tipo: 'etapa', chave: 'etapa' } as const;
const banca = { chave: 'banca', tipoBancaCodigo: 'ORIGINAL', futuro: 'preservado' };
function base() {
  const inicial = baseDaRetificacao();
  return {
    ...inicial,
    documento: {
      ...inicial.documento,
      cronograma: {
        fases: [
          {
            chave: 'fase',
            tipoFaseCodigo: 'FASE',
            noMesmoMomentoDaAnterior: false,
            bancasRequeridas: [banca],
            regraRecurso: { prazoValor: 2 },
          },
        ],
      },
      etapas: [
        {
          chave: 'etapa',
          nome: 'Etapa',
          bancas: [{ ...banca, chave: 'outra' }],
          recursos: [{ prazoValor: 3 }],
        },
      ],
    },
  };
}

function conferirReaplicacao(edicao: RetificacaoEmEdicao): void {
  const documento = edicao.documento();
  expect(documento?.cronograma?.fases?.[0].bancasRequeridas?.[0]).toEqual({
    ...banca,
    tipoBancaCodigo: 'EDITADA',
  });
  expect(documento?.cronograma?.fases?.[0].regraRecurso?.prazoValor).toBe(8);
  conferirEtapa(edicao);
}

function conferirEtapa(edicao: RetificacaoEmEdicao): void {
  const documento = edicao.documento();
  expect(documento?.etapas?.[0].bancas?.[1].chave).toBe('nova');
  expect(documento?.etapas?.[0].recursos?.[0].prazoValor).toBe(9);
}

function editarModalidades(edicao: RetificacaoEmEdicao): void {
  edicao.aplicar((atual) =>
    alterarBanca(atual, fase, 'banca', (item) => definirModalidadesDaConvocacao(item, [])),
  );
  edicao.aplicar((atual) =>
    alterarBanca(atual, etapa, 'outra', (item) => definirModalidadesDaConvocacao(item, undefined)),
  );
}

function conferirModalidadesReaplicadas(edicao: RetificacaoEmEdicao): void {
  const faseAtual = edicao.documento()?.cronograma?.fases?.[0];
  expect(faseAtual?.bancasRequeridas?.[0].modalidadesDaConvocacao).toEqual([]);
  expect(faseAtual?.regraRecurso?.prazoValor).toBe(4);
}

function conferirRetiradaDasModalidades(edicao: RetificacaoEmEdicao): void {
  expect(edicao.documento()?.etapas?.[0].bancas?.[0]).not.toHaveProperty('modalidadesDaConvocacao');
}

describe('Reaplicacao de bancas e recursos', () => {
  let edicao: RetificacaoEmEdicao;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    edicao = TestBed.inject(RetificacaoEmEdicao);
  });
  it('reaplica lista vazia e retirada das modalidades ao trocar a base', () => {
    const inicial = base();
    const documento = alterarBanca(inicial.documento, etapa, 'outra', (atual) =>
      definirModalidadesDaConvocacao(atual, []),
    );
    const original = { ...inicial, documento };
    edicao.abrir(original);
    editarModalidades(edicao);
    const nova = alterarParametrosDoRecursoDaFase(documento, 'fase', () => ({ prazoValor: 4 }));
    expect(edicao.trocarBase({ ...original, documento: nova }).inclusoesEmConflito).toEqual([]);
    conferirModalidadesReaplicadas(edicao);
    conferirRetiradaDasModalidades(edicao);
  });
  it('reaplica banca, inclusao e recursos em partes inalteradas sem gravar', () => {
    const original = base();
    const copia = structuredClone(original);
    edicao.abrir(original);
    edicao.aplicar((documento) =>
      alterarBanca(documento, fase, 'banca', (bancaAtual) => ({
        ...bancaAtual,
        tipoBancaCodigo: 'EDITADA',
      })),
    );
    edicao.aplicar((documento) => ({
      ...documento,
      etapas: documento.etapas?.map((etapaAtual) => ({
        ...etapaAtual,
        bancas: [...(etapaAtual.bancas ?? []), { chave: 'nova', tipoBancaCodigo: 'NOVA' }],
      })),
    }));
    edicao.aplicar((documento) =>
      alterarParametrosDoRecursoDaFase(documento, 'fase', (recurso) => ({
        ...recurso,
        prazoValor: 8,
      })),
    );
    edicao.aplicar((documento) =>
      alterarParametrosDoRecursoDaEtapa(documento, 'etapa', 0, (recurso) => ({
        ...recurso,
        prazoValor: 9,
      })),
    );
    expect(edicao.trocarBase(base()).inclusoesEmConflito).toEqual([]);
    conferirReaplicacao(edicao);
    expect(original).toEqual(copia);
  });
  it('conflita ao alterar banca e recurso modificados na base', () => {
    const original = base();
    edicao.abrir(original);
    edicao.aplicar((documento) =>
      alterarBanca(documento, fase, 'banca', (bancaAtual) => ({
        ...bancaAtual,
        tipoBancaCodigo: 'EDITADA',
      })),
    );
    edicao.aplicar((documento) =>
      alterarParametrosDoRecursoDaFase(documento, 'fase', (recurso) => ({
        ...recurso,
        prazoValor: 8,
      })),
    );
    const nova = alterarParametrosDoRecursoDaFase(
      alterarBanca(original.documento, fase, 'banca', (bancaAtual) => ({
        ...bancaAtual,
        tipoBancaCodigo: 'NOVA',
      })),
      'fase',
      (recurso) => ({ ...recurso, prazoValor: 4 }),
    );
    expect(edicao.trocarBase({ ...original, documento: nova }).inclusoesEmConflito).toEqual([
      {
        parte: 'banca',
        chave: 'banca',
        nome: 'Banca sem nome informado',
        tipoBancaCodigo: 'EDITADA',
      },
      { parte: 'recurso', chave: 'fase', nome: 'Fase sem nome informado' },
    ]);
    expect(edicao.documento()?.cronograma).toEqual(nova.cronograma);
  });
  it('conflita quando a banca retirada foi modificada', () => {
    const original = base();
    edicao.abrir(original);
    edicao.aplicar((documento) => removerBanca(documento, etapa, 'outra'));
    const nova = alterarBanca(original.documento, etapa, 'outra', (bancaAtual) => ({
      ...bancaAtual,
      tipoBancaCodigo: 'NOVA',
    }));
    expect(edicao.trocarBase({ ...original, documento: nova }).inclusoesEmConflito).toEqual([
      {
        parte: 'banca',
        chave: 'outra',
        nome: 'Banca sem nome informado',
        tipoBancaCodigo: 'ORIGINAL',
      },
    ]);
    expect(edicao.documento()?.etapas).toEqual(nova.etapas);
  });
  it('mantem a edicao da fase quando outra etapa mudou', () => {
    const original = base();
    edicao.abrir(original);
    edicao.aplicar((documento) =>
      alterarBanca(documento, fase, 'banca', (bancaAtual) => ({
        ...bancaAtual,
        tipoBancaCodigo: 'EDITADA',
      })),
    );
    const nova = alterarBanca(original.documento, etapa, 'outra', (bancaAtual) => ({
      ...bancaAtual,
      tipoBancaCodigo: 'ATUAL',
    }));
    expect(edicao.trocarBase({ ...original, documento: nova }).inclusoesEmConflito).toEqual([]);
    expect(edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0].tipoBancaCodigo).toBe(
      'EDITADA',
    );
    expect(edicao.documento()?.etapas).toEqual(nova.etapas);
  });

  it('conflita quando a fase editada foi retirada', () => {
    const original = base();
    edicao.abrir(original);
    edicao.aplicar((documento) =>
      alterarBanca(documento, fase, 'banca', (bancaAtual) => ({
        ...bancaAtual,
        tipoBancaCodigo: 'EDITADA',
      })),
    );
    const nova = { ...original.documento, cronograma: { fases: [] } };
    expect(edicao.trocarBase({ ...original, documento: nova }).inclusoesEmConflito).toEqual([
      {
        parte: 'banca',
        chave: 'banca',
        nome: 'Banca sem nome informado',
        tipoBancaCodigo: 'EDITADA',
      },
    ]);
    expect(edicao.documento()?.cronograma?.fases).toEqual([]);
  });
});
