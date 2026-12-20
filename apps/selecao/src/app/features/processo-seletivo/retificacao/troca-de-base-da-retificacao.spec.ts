import { describe, expect, it } from 'vitest';
import { listarDatas } from './datas-da-retificacao';
import { baseDaRetificacao } from './retificacao.testing';
import { compararDatas, prepararEdicoes, prepararTroca } from './troca-de-base-da-retificacao';

describe('Preparação da troca de base', () => {
  it('não informa conflito quando não há datas alteradas', () => {
    expect(compararDatas(null, [], [], [])).toEqual([]);
  });

  it('ignora data incompleta quando não existe base anterior', () => {
    const documento = {
      ...baseDaRetificacao().documento,
      etapas: [{ chave: 'etapa', nome: 'Prova' }],
    };
    const parte = listarDatas(documento)[0];
    expect(parte).toBeDefined();
    expect(compararDatas(null, [], [{ parte, campo: 'inicio' }], [])).toEqual([]);
  });

  it('reúne os resultados sem registrar conflito quando não há edição anterior', () => {
    const documento = baseDaRetificacao().documento;
    const edicoes = prepararEdicoes(undefined, documento, null);
    expect(prepararTroca([], [], edicoes)).toEqual({
      datas: [],
      inclusoesEmConflito: [],
      preenchimentoDescartado: false,
    });
    expect(edicoes.aplicar(documento)).toEqual(documento);
  });
});
