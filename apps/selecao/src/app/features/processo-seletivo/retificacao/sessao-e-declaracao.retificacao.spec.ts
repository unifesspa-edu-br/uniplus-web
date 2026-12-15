import { FormaDaSessaoDaBanca } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';
import { alterarBanca } from '../wizard/documento/edicoes/bancas.edicao';
import {
  definirDataDeLiberacao,
  definirFormaDaSessao,
} from '../wizard/documento/edicoes/sessao-e-declaracao.edicao';
import { reaplicarEdicoesDeBancasERecursos } from './configuracao-preparada/reaplicacao-de-bancas-e-recursos';

const lugar = { tipo: 'fase', chave: 'fase' } as const;
function base() {
  const original = baseDaRetificacao();
  return {
    ...original,
    documento: {
      ...original.documento,
      cronograma: {
        fases: [
          {
            chave: 'fase',
            tipoFaseCodigo: 'TIPO',
            noMesmoMomentoDaAnterior: false,
            bancasRequeridas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', futuro: 7 }],
          },
        ],
      },
    },
  };
}
function mudar(valor: string) {
  return (documento: DocumentoDaConfiguracao) =>
    alterarBanca(documento, lugar, 'banca', (banca) =>
      definirDataDeLiberacao(
        definirFormaDaSessao(
          banca,
          valor ? { forma: FormaDaSessaoDaBanca.PRESENCIAL, local: valor } : undefined,
        ),
        valor ? '2027-01-12T10:30' : '',
      ),
    );
}
it('desfaz e reaplica no 412 ou registra conflito', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const original = base();
  edicao.abrir(original);
  edicao.aplicar(mudar('Sala'));
  edicao.aplicar(mudar(''));
  expect(edicao.alterada()).toBe(false);
  edicao.aplicar(mudar('Sala'));
  expect(edicao.trocarBase(base()).inclusoesEmConflito).toEqual([]);
  expect(edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0]).toEqual({
    ...original.documento.cronograma.fases[0].bancasRequeridas[0],
    formaDaSessao: {
      forma: FormaDaSessaoDaBanca.PRESENCIAL,
      local: 'Sala',
    },
    declaracaoDeParticipacao: { liberacao: { data: '2027-01-12T13:30:00Z' } },
  });
  const nova = { ...original, documento: mudar('Outra sala')(original.documento) };
  expect(edicao.trocarBase(nova).inclusoesEmConflito).toEqual([
    { parte: 'banca', chave: 'banca', nome: 'Banca sem nome informado', tipoBancaCodigo: 'TIPO' },
  ]);
});
it('reaplica os campos tambem na banca da etapa', () => {
  const banca = { chave: 'banca', tipoBancaCodigo: 'TIPO', futuro: 7 };
  const original: DocumentoDaConfiguracao = {
    ...base().documento,
    etapas: [{ chave: 'etapa', bancas: [banca] }],
  };
  const editada = definirDataDeLiberacao(
    definirFormaDaSessao(banca, {
      forma: FormaDaSessaoDaBanca.VIDEOCONFERENCIA,
      enderecoInstitucional: 'endereco',
    }),
    '2027-01-12T10:30',
  );
  const documento = { ...original, etapas: [{ chave: 'etapa', bancas: [editada] }] };
  const reaplicacao = reaplicarEdicoesDeBancasERecursos(original, original, documento);
  expect(reaplicacao.conflitos).toEqual([]);
  expect(reaplicacao.aplicar(original).etapas?.[0].bancas?.[0]).toEqual(editada);
  const nova = {
    ...original,
    etapas: [
      {
        chave: 'etapa',
        bancas: [
          {
            ...banca,
            formaDaSessao: {
              forma: FormaDaSessaoDaBanca.PRESENCIAL,
              local: 'Sala',
            },
          },
        ],
      },
    ],
  };
  expect(reaplicarEdicoesDeBancasERecursos(original, nova, documento).conflitos).toEqual([
    { parte: 'banca', chave: 'banca', nome: 'Banca sem nome informado', tipoBancaCodigo: 'TIPO' },
  ]);
});
