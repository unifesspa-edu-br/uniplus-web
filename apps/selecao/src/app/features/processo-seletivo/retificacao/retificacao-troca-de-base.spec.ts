import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { editarData, listarDatas } from './datas-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';

const inicio = '2027-01-01T12:00:00Z';
const informado = '2027-01-03T12:00:00Z';
const atual = '2027-01-02T12:00:00Z';

function baseComFases(inicioPrimeira = inicio) {
  const base = baseDaRetificacao();
  const documento = {
    ...base.documento,
    cronograma: {
      fases: [
        {
          chave: 'primeira',
          tipoFaseCodigo: 'INSCRICAO',
          noMesmoMomentoDaAnterior: false,
          tipoFaseNome: 'Inscrição',
          inicio: inicioPrimeira,
        },
        {
          chave: 'segunda',
          tipoFaseCodigo: 'RESULTADO',
          noMesmoMomentoDaAnterior: false,
          tipoFaseNome: 'Resultado',
          inicio,
        },
      ],
    },
    etapas: [{ chave: 'etapa', nome: 'Prova', inicio }],
  } as DocumentoDaConfiguracao;
  return { ...base, documento };
}

function exigir<T>(valor: T | null | undefined): T {
  if (valor == null) throw new Error('Dado de teste ausente');
  return valor;
}

describe('Troca da base da retificação', () => {
  let edicao: RetificacaoEmEdicao;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    edicao = TestBed.inject(RetificacaoEmEdicao);
  });

  function informar(chave: string): void {
    const parte = exigir(
      listarDatas(exigir(edicao.documento())).find((item) => item.chave === chave),
    );
    edicao.aplicar(editarData(parte, 'inicio', '2027-01-03T09:00', parte));
  }

  it('reaplica por chave na ordem nova, preservando o restante integralmente e informando o conflito', () => {
    const base = baseComFases();
    edicao.abrir(base);
    informar('primeira');
    informar('etapa');
    const nova = baseComFases(atual);
    const fases = exigir(exigir(nova.documento.cronograma).fases);
    const documento = {
      ...nova.documento,
      identificacao: { nome: 'Nova configuração' },
      cronograma: { ...exigir(nova.documento.cronograma), fases: [fases[1], fases[0]] },
    };
    const revisao = edicao.revisaoDaEdicao();
    const conflitos = edicao.trocarBase({ ...nova, documento }).datas;
    expect(conflitos).toEqual([
      {
        parte: 'fase',
        chave: 'primeira',
        nome: 'Inscrição',
        campo: 'inicio',
        aoAbrirEra: inicio,
        agoraE: atual,
        voceInformou: informado,
        retirada: false,
      },
    ]);
    expect(edicao.documento()).toEqual({
      ...documento,
      cronograma: {
        ...documento.cronograma,
        fases: [fases[1], { ...fases[0], inicio: informado }],
      },
      etapas: [{ ...exigir(documento.etapas)[0], inicio: informado }],
    });
    expect(edicao.revisaoDaEdicao()).toBe(revisao + 1);
  });

  it('retorna a inclusão em conflito com a nova versão', () => {
    const base = baseDaRetificacao();
    edicao.abrir(base);
    edicao.aplicar((documento) => ({ ...documento, etapas: [{ chave: 'nova', nome: 'Editada' }] }));
    const documento = { ...base.documento, etapas: [{ chave: 'nova', nome: 'Publicada' }] };
    expect(edicao.trocarBase({ ...base, documento }).inclusoesEmConflito).toEqual([
      { parte: 'etapa', chave: 'nova', nome: 'Editada' },
    ]);
    expect(edicao.documento()?.etapas).toEqual(documento.etapas);
  });

  it('informa a data de uma fase retirada', () => {
    edicao.abrir(baseComFases());
    informar('primeira');
    const nova = baseComFases();
    const documento = {
      ...nova.documento,
      cronograma: { fases: [exigir(exigir(nova.documento.cronograma).fases)[1]] },
    };
    expect(edicao.trocarBase({ ...nova, documento }).datas).toEqual([
      {
        parte: 'fase',
        chave: 'primeira',
        nome: 'Inscrição',
        campo: 'inicio',
        aoAbrirEra: inicio,
        agoraE: undefined,
        voceInformou: informado,
        retirada: true,
      },
    ]);
  });

  it('não registra conflito nem alteração quando o valor informado já está na nova base', () => {
    edicao.abrir(baseComFases());
    informar('primeira');
    const nova = baseComFases(informado);
    expect(edicao.trocarBase(nova)).toEqual({
      datas: [],
      inclusoesEmConflito: [],
      preenchimentoDescartado: false,
    });
    expect(edicao.documento()).toBe(nova.documento);
    expect(edicao.alterada()).toBe(false);
  });
});
