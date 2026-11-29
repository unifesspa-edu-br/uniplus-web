import { HttpHeaders } from '@angular/common/http';
import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { apiOk, ProblemI18nService } from '@uniplus/shared-core/http';
import { TipoDeCampoCodigo, TipoRestricaoValorCodigo } from './schema';
import { VocabulariosDeConfiguracaoApi } from './vocabularios-de-configuracao.api';
import {
  fornecerVocabularioDeTiposDeRestricao,
  VOCABULARIO_DE_TIPOS_DE_RESTRICAO,
} from './vocabularios';

const FAIXA = { codigo: TipoRestricaoValorCodigo.FAIXA_NUMERICA, rotulo: 'Faixa de valores' };
const TAMANHO = { codigo: TipoRestricaoValorCodigo.TAMANHO_TEXTO, rotulo: 'Tamanho do texto' };
const sucesso = (itens: readonly unknown[]) => of(apiOk(itens, 200, new HttpHeaders()));

function abrirTela(listarTiposDeRestricaoValor: (tipo: string) => unknown) {
  TestBed.configureTestingModule({
    providers: [
      { provide: VocabulariosDeConfiguracaoApi, useValue: { listarTiposDeRestricaoValor } },
    ],
  });
  const tela = createEnvironmentInjector(
    [fornecerVocabularioDeTiposDeRestricao()],
    TestBed.inject(EnvironmentInjector),
  );
  return tela.get(VOCABULARIO_DE_TIPOS_DE_RESTRICAO);
}

const listagemSemFalha = (tipo: string) =>
  sucesso(tipo === 'ENDERECO' || tipo === 'SIM_OU_NAO' ? [] : [FAIXA]);
const listagemComFalhaInicial = () => (tipo: string) =>
  tipo === 'TEXTO' ? throwError(() => new Error('falha')) : listagemSemFalha(tipo);

const listas = (para: (tipo: TipoDeCampoCodigo) => readonly (typeof FAIXA)[]) =>
  Object.fromEntries(Object.values(TipoDeCampoCodigo).map((tipo) => [tipo, para(tipo)]));

describe('vocabulário dos tipos de restrição', () => {
  it('faz um pedido por tipo de campo e guarda cada lista no tipo dela', () => {
    const listar = vi.fn((tipo: string) => sucesso(tipo === 'NUMERO' ? [FAIXA] : []));
    const vocabulario = abrirTela(listar);

    vocabulario.carregar();

    expect(listar.mock.calls.map(([tipo]) => tipo).sort()).toEqual(
      Object.values(TipoDeCampoCodigo).sort(),
    );
    expect(vocabulario.listas()).toEqual(listas((tipo) => (tipo === 'NUMERO' ? [FAIXA] : [])));
  });

  it('não pede de novo ao carregar outra vez as listas que chegaram', () => {
    const listar = vi.fn(() => sucesso([TAMANHO]));
    const vocabulario = abrirTela(listar);

    vocabulario.carregar();
    vocabulario.carregar();

    expect(listar).toHaveBeenCalledTimes(Object.values(TipoDeCampoCodigo).length);
  });

  it('ao carregar outra vez, refaz só as listas que falharam e não repete as vazias legítimas', () => {
    const listar = vi.fn(listagemComFalhaInicial());
    const vocabulario = abrirTela(listar);
    vocabulario.carregar();
    listar.mockClear();
    listar.mockImplementation(listagemSemFalha);

    vocabulario.carregar();

    expect(listar.mock.calls).toEqual([['TEXTO']]);
    expect(vocabulario.erro()).toBeNull();
    expect(vocabulario.listas()).toEqual(
      listas((tipo) => (tipo === 'ENDERECO' || tipo === 'SIM_OU_NAO' ? [] : [FAIXA])),
    );
  });

  it('lista vazia de resposta boa não é erro', () => {
    const vocabulario = abrirTela(() => sucesso([]));

    vocabulario.carregar();

    expect(vocabulario.erro()).toBeNull();
    expect(vocabulario.carregando()).toBe(false);
  });

  it('avisa quando a leitura de algum tipo de campo falha, sem perder as outras listas', () => {
    const listar = (tipo: string) =>
      tipo === 'TEXTO' ? throwError(() => new Error('falha')) : sucesso([FAIXA]);
    const vocabulario = abrirTela(listar);

    vocabulario.carregar();

    expect(vocabulario.erro()).toBe(new ProblemI18nService().semResposta().title);
    expect(vocabulario.listas()).toEqual(listas((tipo) => (tipo === 'TEXTO' ? [] : [FAIXA])));
  });

  it('segue carregando enquanto alguma resposta não chegou', () => {
    const vocabulario = abrirTela((tipo) => (tipo === 'DATA' ? new Subject() : sucesso([FAIXA])));

    vocabulario.carregar();

    expect(vocabulario.erro()).toBeNull();
    expect(vocabulario.carregando()).toBe(true);
  });
});
