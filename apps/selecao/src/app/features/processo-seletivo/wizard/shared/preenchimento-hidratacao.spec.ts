import { TestBed } from '@angular/core/testing';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../processo-seletivo.store';
import { registrarVagasGravadas } from '../leituras-do-servidor';
import { hidratarDraft } from './hidratacao';
import { DRAFT, dtoCom } from './hidratacao.testing';

const bloco = {
  regraDeOcupacao: { codigo: 'OCUPACAO', versao: 'v2', hash: 'hash' },
  regraDoQuadroDeRemanejamento: { codigo: 'QUADRO', versao: 'v3', hash: 'hash' },
  regraDoMomentoDoRemanejamento: { codigo: 'MOMENTO', versao: 'v4', hash: 'hash' },
  ordemDeOcupacao: ['AC', 'AC_PCD'],
  quadroDeRemanejamento: [{ modalidadeCodigo: 'AC', destinos: [] }],
};
const escolha = {
  regraDeOcupacao: { codigo: 'OCUPACAO', versao: 'v2' },
  regraDoQuadro: { codigo: 'QUADRO', versao: 'v3' },
  regraDoMomento: { codigo: 'MOMENTO', versao: 'v4' },
  ordemDeOcupacao: bloco.ordemDeOcupacao,
};

describe('hidratação do preenchimento', () => {
  it('guarda as escolhas e a ordem sem guardar o quadro', () => {
    const dto = { ...dtoCom([]), preenchimentoDasVagas: bloco } as ProcessoSeletivoDto;
    expect(hidratarDraft(DRAFT, dto).vagas.preenchimento).toEqual(escolha);
  });

  it('mantém a regra de momento ausente', () => {
    const dto = {
      ...dtoCom([]),
      preenchimentoDasVagas: { ...bloco, regraDoMomentoDoRemanejamento: null },
    } as ProcessoSeletivoDto;
    expect(hidratarDraft(DRAFT, dto).vagas.preenchimento?.regraDoMomento).toBeNull();
  });

  it('deixa a escolha nula quando o bloco está ausente', () => {
    expect(hidratarDraft(DRAFT, dtoCom([])).vagas.preenchimento).toBeNull();
  });

  it('registra a leitura para consulta e limpa ao reiniciar', () => {
    const store = TestBed.configureTestingModule({ providers: [ProcessoSeletivoStore] }).inject(
      ProcessoSeletivoStore,
    );
    const dto = { ...dtoCom([]), preenchimentoDasVagas: bloco } as ProcessoSeletivoDto;
    registrarVagasGravadas(store, dto);
    expect(store.preenchimentoGravado()).toEqual(escolha);
    store.reset();
    expect(store.preenchimentoGravado()).toBeNull();
  });

  it('hidrata o preenchimento de um processo em consulta', () => {
    const store = TestBed.configureTestingModule({ providers: [ProcessoSeletivoStore] }).inject(
      ProcessoSeletivoStore,
    );
    const dto = {
      ...dtoCom([]),
      id: 'processo-1',
      situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
      preenchimentoDasVagas: bloco,
    } as ProcessoSeletivoDto;
    store.hidratar(dto);
    expect(store.emConsulta()).toBe(true);
    expect(store.draft().vagas.preenchimento).toEqual(escolha);
  });
});
