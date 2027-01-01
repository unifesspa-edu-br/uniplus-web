import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { CatalogoDasRegrasDoPreenchimento } from '../../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { CatalogosDeAtendimento } from '../../atendimento/catalogos-de-atendimento.service';
import { CatalogosDeDistribuicao } from '../../vagas/catalogos-de-distribuicao.service';
import { CatalogoDeDocumentos } from './catalogo-de-documentos.service';
import { CatalogoDeFases } from './catalogo-de-fases.service';
import { CatalogoDeRegras } from './catalogo-de-regras.service';

const FALHA = { status: 500, statusText: 'Erro' };

interface Conjunto {
  carregar(): void;
  recarregar?(): void;
}

interface Caso<C extends Conjunto = Conjunto> {
  readonly nome: string;
  readonly tipo: Type<C>;
  readonly listas: number;
  readonly falha: (conjunto: C) => string | null;
  /** Quantos itens o conjunto aplicou, somadas as listas. */
  readonly aplicados: (conjunto: C) => number;
}

const caso = <C extends Conjunto>(dados: Caso<C>) => dados as unknown as Caso;

const CONJUNTOS: readonly Caso[] = [
  caso({
    nome: 'fases e precedências',
    tipo: CatalogoDeFases,
    listas: 2,
    falha: (c) => c.erro(),
    aplicados: (c) => c.fases().length + c.precedencias().length,
  }),
  caso({
    nome: 'categorias e tipos de documento',
    tipo: CatalogoDeDocumentos,
    listas: 2,
    falha: (c) => c.erro(),
    aplicados: (c) => c.categorias().length + c.tiposDocumento().length,
  }),
  caso({
    nome: 'regras do cronograma',
    tipo: CatalogoDeRegras,
    listas: 4,
    falha: (c) => c.erro(),
    aplicados: (c) =>
      c.regrasRecurso().length +
      c.regrasProcedimento().length +
      c.regrasContagem().length +
      c.regrasConsolidacao().length,
  }),
  caso({
    nome: 'regras do preenchimento',
    tipo: CatalogoDasRegrasDoPreenchimento,
    listas: 3,
    falha: (c) => c.leitura.erro(),
    aplicados: (c) => c.regras().length,
  }),
  caso({
    nome: 'distribuição de vagas',
    tipo: CatalogosDeDistribuicao,
    listas: 6,
    falha: (c) => c.erro(),
    aplicados: (c) =>
      c.ofertas().length +
      c.cursos().length +
      c.modalidades().length +
      c.referencias().length +
      c.regrasDistribuicao().length +
      c.regrasAjuste().length,
  }),
  caso({
    nome: 'atendimento especializado',
    tipo: CatalogosDeAtendimento,
    listas: 3,
    falha: (c) => c.erro(),
    aplicados: (c) => c.condicoes().length + c.recursos().length + c.tiposDeficiencia().length,
  }),
];

let http: HttpTestingController;

function montar(tipo: Type<Conjunto>): Conjunto {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: CONFIGURACAO_BASE_PATH, useValue: '' },
      { provide: SELECAO_BASE_PATH, useValue: '' },
      tipo,
    ],
  });
  http = TestBed.inject(HttpTestingController);
  return TestBed.inject(tipo);
}

const pedidos = (): TestRequest[] => http.match(() => true);
const endereco = (pedido: TestRequest): string => pedido.request.urlWithParams;
const responder = (lista: readonly TestRequest[]): void =>
  lista.forEach((pedido) => pedido.flush([{ id: endereco(pedido) }]));

function falharSo(lidos: readonly TestRequest[], posicao: number): string {
  lidos[posicao].flush(null, FALHA);
  responder(lidos.filter((_, indice) => indice !== posicao));
  return endereco(lidos[posicao]);
}

describe.each(CONJUNTOS)(
  'Nova tentativa do conjunto: $nome',
  ({ tipo, listas, falha, aplicados }) => {
    afterEach(() => http.verify());

    it('pede de novo só a lista que falhou e aplica o conjunto inteiro', () => {
      for (let posicao = 0; posicao < listas; posicao++) {
        TestBed.resetTestingModule();
        const conjunto = montar(tipo);
        conjunto.carregar();
        const lidos = pedidos();
        expect(lidos).toHaveLength(listas);
        const falho = falharSo(lidos, posicao);
        expect(falha(conjunto)).not.toBeNull();
        expect(aplicados(conjunto)).toBe(0);

        conjunto.carregar();
        const repetidos = pedidos();

        expect(repetidos.map(endereco)).toEqual([falho]);
        responder(repetidos);
        expect(falha(conjunto)).toBeNull();
        expect(aplicados(conjunto)).toBe(listas);
        http.verify();
      }
    });
  },
);

describe.each(CONJUNTOS.slice(0, 4))(
  'Releitura depois do sucesso do conjunto: $nome',
  ({ tipo, listas }) => {
    afterEach(() => http.verify());

    it('pede todas as listas, mesmo as que não falharam na vez anterior', () => {
      const conjunto = montar(tipo);
      conjunto.carregar();
      falharSo(pedidos(), 0);
      conjunto.carregar();
      responder(pedidos());

      conjunto.recarregar?.();
      const relidos = pedidos();

      expect(relidos).toHaveLength(listas);
      responder(relidos);
    });
  },
);
