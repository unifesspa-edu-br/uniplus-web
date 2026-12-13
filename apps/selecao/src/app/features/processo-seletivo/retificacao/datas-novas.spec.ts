import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { listarDatas } from './datas-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';

function incluirPartes(edicao: RetificacaoEmEdicao): void {
  edicao.aplicar((documento) => ({
    ...documento,
    cronograma: {
      fases: [{ chave: 'nova', tipoFaseCodigo: 'TIPO', noMesmoMomentoDaAnterior: false }],
    },
    etapas: [{ chave: 'etapa-nova' }],
  }));
}

function partesDaEdicao(edicao: RetificacaoEmEdicao) {
  const documento = edicao.documento();
  if (!documento) throw new Error('Documento ausente');
  return listarDatas(documento);
}

it('grava datas digitadas em fase e etapa novas', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(baseDaRetificacao());
  incluirPartes(edicao);
  const partes = partesDaEdicao(edicao);
  for (const parte of partes)
    edicao.datas
      .grupo(parte)
      .controls.inicio.setValue({ texto: '2027-02-01T10:00', incompleta: false });
  expect(partesDaEdicao(edicao).map((parte) => parte.inicio)).toEqual([
    '2027-02-01T13:00:00Z',
    '2027-02-01T13:00:00Z',
  ]);
});
