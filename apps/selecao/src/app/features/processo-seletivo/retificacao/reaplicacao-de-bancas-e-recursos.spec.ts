import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';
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

describe('Reaplicacao de bancas e recursos', () => {
  let edicao: RetificacaoEmEdicao;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    edicao = TestBed.inject(RetificacaoEmEdicao);
  });
  it('reaplica banca, inclusao e recursos em partes inalteradas sem gravar', () => {
    const original = base();
    const copia = structuredClone(original);
    edicao.abrir(original);
    edicao.aplicar((d) =>
      alterarBanca(d, fase, 'banca', (b) => ({ ...b, tipoBancaCodigo: 'EDITADA' })),
    );
    edicao.aplicar((d) => ({
      ...d,
      etapas: d.etapas?.map((e) => ({
        ...e,
        bancas: [...(e.bancas ?? []), { chave: 'nova', tipoBancaCodigo: 'NOVA' }],
      })),
    }));
    edicao.aplicar((d) =>
      alterarParametrosDoRecursoDaFase(d, 'fase', (r) => ({ ...r, prazoValor: 8 })),
    );
    edicao.aplicar((d) =>
      alterarParametrosDoRecursoDaEtapa(d, 'etapa', 0, (r) => ({ ...r, prazoValor: 9 })),
    );
    expect(edicao.trocarBase(base()).inclusoesEmConflito).toEqual([]);
    conferirReaplicacao(edicao);
    expect(original).toEqual(copia);
  });
  it('conflita ao alterar banca e recurso modificados na base', () => {
    const original = base();
    edicao.abrir(original);
    edicao.aplicar((d) =>
      alterarBanca(d, fase, 'banca', (b) => ({ ...b, tipoBancaCodigo: 'EDITADA' })),
    );
    edicao.aplicar((d) =>
      alterarParametrosDoRecursoDaFase(d, 'fase', (r) => ({ ...r, prazoValor: 8 })),
    );
    const nova = alterarParametrosDoRecursoDaFase(
      alterarBanca(original.documento, fase, 'banca', (b) => ({ ...b, tipoBancaCodigo: 'NOVA' })),
      'fase',
      (r) => ({ ...r, prazoValor: 4 }),
    );
    expect(edicao.trocarBase({ ...original, documento: nova }).inclusoesEmConflito).toEqual([
      {
        parte: 'banca',
        chave: 'banca',
        nome: 'Banca sem nome informado',
        tipoBancaCodigo: 'EDITADA',
      },
      { parte: 'recurso', chave: 'fase', nome: 'FASE' },
    ]);
    expect(edicao.documento()?.cronograma).toEqual(nova.cronograma);
  });
  it('conflita quando a banca retirada foi modificada', () => {
    const original = base();
    edicao.abrir(original);
    edicao.aplicar((d) => removerBanca(d, etapa, 'outra'));
    const nova = alterarBanca(original.documento, etapa, 'outra', (b) => ({
      ...b,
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
    edicao.aplicar((d) =>
      alterarBanca(d, fase, 'banca', (b) => ({ ...b, tipoBancaCodigo: 'EDITADA' })),
    );
    const nova = alterarBanca(original.documento, etapa, 'outra', (b) => ({
      ...b,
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
    edicao.aplicar((d) =>
      alterarBanca(d, fase, 'banca', (b) => ({ ...b, tipoBancaCodigo: 'EDITADA' })),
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
