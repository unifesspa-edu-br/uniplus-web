import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { editarData, listarDatas } from '../../retificacao/datas-da-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import {
  desfazerRetirada,
  retirarExigencia,
  substituirNovasExigencias,
} from './alteracoes-das-exigencias';

const documento = {
  ...baseDaRetificacao().documento,
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        noMesmoMomentoDaAnterior: false,
        inicio: '2027-01-01T03:00:00Z',
      },
    ],
  },
  documentosExigidos: { exigencias: [{ chave: 'a', obrigatorio: true }], regrasDeComprovacao: [] },
} as DocumentoDaConfiguracao;
const base = { ...baseDaRetificacao(), documento };

describe('estado das exigências na retificação', () => {
  it('marca a alteração, desfaz e limpa ao descartar e fechar', () => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir(base);
    edicao.alterarExigencias((atuais) => retirarExigencia(atuais, 'a'));
    expect(edicao.alterada()).toBe(true);
    edicao.alterarExigencias((atuais) => desfazerRetirada(atuais, 'a'));
    expect(edicao.documento()).toBe(documento);
    expect(edicao.alterada()).toBe(false);
    edicao.alterarExigencias((atuais) => retirarExigencia(atuais, 'a'));
    edicao.descartar();
    expect(edicao.documento()).toBe(documento);
    edicao.alterarExigencias((atuais) => retirarExigencia(atuais, 'a'));
    edicao.fechar();
    edicao.abrir(base);
    expect(edicao.documento()).toBe(documento);
  });
  it('conserva datas e exigências ao trocar base e não duplica ao aplicar edição', () => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir(base);
    const parte = listarDatas(documento)[0];
    edicao.aplicar(editarData(parte, 'inicio', '2027-01-02T00:00', parte));
    edicao.alterarExigencias((atuais) =>
      substituirNovasExigencias(retirarExigencia(atuais, 'a'), {
        ...atuais.novas,
        exigencias: [{ chave: 'nova', obrigatorio: true }],
      }),
    );
    edicao.aplicar((atual) => ({ ...atual, identificacao: { nome: 'Editado' } }));
    expect(edicao.documento()?.documentosExigidos?.exigencias).toEqual([
      { chave: 'nova', obrigatorio: true },
    ]);
    edicao.trocarBase({ ...base, versao: 4, documento: { ...documento, versao: 4 } });
    expect(edicao.documento()?.cronograma?.fases?.[0].inicio).toBe('2027-01-02T03:00:00Z');
    expect(edicao.documento()?.documentosExigidos?.exigencias).toEqual([
      { chave: 'nova', obrigatorio: true },
    ]);
    expect(edicao.alterada()).toBe(true);
  });
});
