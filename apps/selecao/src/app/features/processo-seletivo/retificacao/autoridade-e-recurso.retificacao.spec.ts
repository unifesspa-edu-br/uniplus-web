import { FormaDeAberturaDoRecurso, RegraDeDivisaoDeVotos } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';
import { naFase } from '../wizard/documento/edicoes/fases-do-cronograma.edicao';
import { definirBancaResponsavelDaPublicacaoPrevista } from '../wizard/documento/edicoes/autoridade-e-recurso.edicao';

function base() {
  return {
    ...baseDaRetificacao(),
    documento: {
      ...baseDaRetificacao().documento,
      cronograma: {
        fases: [
          {
            chave: 'fase',
            tipoFaseCodigo: 'TIPO',
            noMesmoMomentoDaAnterior: false,
            publicacoesPrevistas: [{ atoCodigo: 'ATO', bancaResponsavelChave: 'a', futuro: 1 }],
          },
        ],
      },
    },
  };
}
function mudar(chave: string) {
  return (documento: DocumentoDaConfiguracao) =>
    naFase(documento, 'fase', (fase) => ({
      ...fase,
      publicacoesPrevistas: fase.publicacoesPrevistas?.map((item) =>
        definirBancaResponsavelDaPublicacaoPrevista(item, chave),
      ),
    }));
}
it('desfaz e reaplica no 412, registrando conflito na parte alterada', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const original = base();
  edicao.abrir(original);
  edicao.aplicar(mudar('b'));
  edicao.aplicar(mudar('a'));
  expect(edicao.alterada()).toBe(false);
  edicao.aplicar(mudar('b'));
  expect(edicao.trocarBase(base()).inclusoesEmConflito).toEqual([]);
  expect(edicao.documento()?.cronograma?.fases?.[0].publicacoesPrevistas?.[0]).toEqual({
    atoCodigo: 'ATO',
    bancaResponsavelChave: 'b',
    futuro: 1,
  });
  const nova = { ...original, documento: mudar('c')(original.documento) };
  expect(edicao.trocarBase(nova).inclusoesEmConflito).toEqual([
    { parte: 'fase', chave: 'fase', nome: 'Fase sem nome informado' },
  ]);
});

it('reaplica as formas e os campos da etapa e detecta alteracoes concorrentes', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const original = base();
  const documento: DocumentoDaConfiguracao = {
    ...original.documento,
    cronograma: {
      fases: [
        {
          chave: 'fase',
          tipoFaseCodigo: 'TIPO',
          noMesmoMomentoDaAnterior: false,
          regraRecurso: { regraCodigo: 'REGRA' },
        },
      ],
    },
    etapas: [
      {
        chave: 'etapa',
        recursos: [{ regraCodigo: 'REGRA' }],
        publicacoesPrevistas: [{ atoCodigo: 'ATO' }],
      },
    ],
  };
  const inicial = { ...original, documento };
  edicao.abrir(inicial);
  edicao.aplicar((atual) => ({
    ...atual,
    cronograma: {
      ...atual.cronograma,
      fases: atual.cronograma?.fases?.map((fase) => ({
        ...fase,
        regraRecurso: {
          ...fase.regraRecurso,
          formaDeAberturaDoRecurso: FormaDeAberturaDoRecurso.RESULTADO_PRELIMINAR_CONSOLIDADO,
        },
      })),
    },
    etapas: atual.etapas?.map((etapa) => ({
      ...etapa,
      regraDeDivisaoDeVotos: RegraDeDivisaoDeVotos.RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA,
      publicacoesPrevistas: [{ atoCodigo: 'ATO', bancasQuePublicamChaves: ['a', 'b'] }],
      recursos: [
        {
          regraCodigo: 'REGRA',
          formaDeAberturaDoRecurso: FormaDeAberturaDoRecurso.RESULTADO_PRELIMINAR_CONSOLIDADO,
        },
      ],
    })),
  }));
  const editado = edicao.documento();
  expect(edicao.trocarBase(inicial).inclusoesEmConflito).toEqual([]);
  expect(edicao.documento()).toEqual(editado);
  const nova = {
    ...inicial,
    documento: {
      ...documento,
      etapas: [
        {
          chave: 'etapa',
          recursos: [{ regraCodigo: 'OUTRA' }],
          publicacoesPrevistas: [{ atoCodigo: 'OUTRO' }],
        },
      ],
    },
  };
  expect(edicao.trocarBase(nova).inclusoesEmConflito.map((conflito) => conflito.parte)).toEqual([
    'recurso',
    'etapa',
  ]);
});
