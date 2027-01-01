import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import type { Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';
import { CatalogoDeFases } from '../cronograma/catalogos/catalogo-de-fases.service';
import { CatalogoDeTiposDeEtapa } from '../cronograma/catalogos/catalogo-de-tipos-de-etapa.service';
import { DesempatePassoComponent } from '../desempate/desempate.component';
import { EliminacaoPassoComponent } from '../eliminacao/eliminacao.component';
import { FadaPassoComponent } from '../fada/fada.component';
import { FormulaPassoComponent } from '../formula/formula.component';
import { CatalogosDeClassificacao } from './catalogos-de-classificacao.service';
import { GravacaoDaClassificacao } from './gravacao-da-classificacao.service';
import { LeituraDoCadastroDePesos } from './leitura-do-cadastro-de-pesos.service';

const PASSOS: Readonly<Record<string, Type<unknown>>> = {
  Fórmula: FormulaPassoComponent,
  Eliminação: EliminacaoPassoComponent,
  FADA: FadaPassoComponent,
  Desempate: DesempatePassoComponent,
};

const FALHAS: readonly (readonly [string, string])[] = [
  ['REGRA_ARREDONDAMENTO', 'Fórmula'],
  ['REGRA_ELIMINACAO', 'Eliminação'],
  ['REGRA_FADA', 'FADA'],
  ['CRITERIO_DESEMPATE', 'Desempate'],
];

const LISTAS = {
  REGRA_CALCULO: 'regrasCalculo',
  REGRA_ARREDONDAMENTO: 'regrasArredondamento',
  REGRA_ORDEM_ALOCACAO: 'regrasOrdemAlocacao',
  REGRA_ELIMINACAO: 'regrasEliminacao',
  REGRA_FADA: 'regrasFada',
  CRITERIO_DESEMPATE: 'criteriosDesempate',
} as const;

const CODIGOS: Readonly<Record<string, string>> = {
  REGRA_CALCULO: 'FORMULA_MEDIA_PONDERADA',
  REGRA_ARREDONDAMENTO: 'PRECISAO_TRUNCAR',
  REGRA_ORDEM_ALOCACAO: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
  REGRA_ELIMINACAO: 'ELIMINACAO_ZERO_EM_AREA',
  REGRA_FADA: 'BONUS-MULTIPLICATIVO',
  CRITERIO_DESEMPATE: 'DESEMPATE_MAIOR_IDADE',
};

function regrasDoTipo(tipo: string) {
  return [
    {
      codigo: CODIGOS[tipo],
      versao: '1.0',
      tipo: { codigo: tipo, rotulo: tipo },
      declaracaoDaRegra: {},
      invariantes: {},
      baseLegal: 'Base fictícia',
      hash: `hash-${tipo}`,
      modalidadesAdmitidas: null,
      ramoDaDistribuicao: null,
    },
  ];
}

/** Os tipos de regra que a tela tem para oferecer. */
function tiposComOpcoes(): string[] {
  const catalogos = TestBed.inject(CatalogosDeClassificacao);
  return Object.entries(LISTAS)
    .filter(([, lista]) => catalogos[lista]().length > 0)
    .map(([tipo]) => tipo);
}

let telas: Map<string, ComponentFixture<unknown>>;
let http: HttpTestingController;

function montar(): void {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      CadastroInicial,
      GravacaoDoProcesso,
      CatalogosDeClassificacao,
      GravacaoDaClassificacao,
      LeituraDoCadastroDePesos,
      CatalogoDeFases,
      CatalogoDeDados,
      CatalogoDeTiposDeEtapa,
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: PermissoesService, useValue: { tem: () => false } },
      { provide: ReleituraDoSnapshot, useValue: {} },
      { provide: SELECAO_BASE_PATH, useValue: '' },
      { provide: CONFIGURACAO_BASE_PATH, useValue: '' },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  telas = new Map(
    Object.entries(PASSOS).map(([nome, tipo]) => [nome, TestBed.createComponent(tipo)]),
  );
  atualizar();
}

function atualizar(): void {
  telas.forEach((tela) => tela.detectChanges());
}

const pedidosDeRegras = (): TestRequest[] =>
  http.match((pedido) => pedido.url.includes('regras-catalogo'));

function botaoDoAviso(passo: string): HTMLButtonElement | null {
  const raiz = telas.get(passo)?.nativeElement as HTMLElement;
  const aviso = Array.from(raiz.querySelectorAll('ui-falha-de-leitura')).find((item) =>
    item.textContent?.includes('Catálogos de regras'),
  );
  return aviso?.querySelector('button') ?? null;
}

const passosComAviso = (): string[] =>
  Object.keys(PASSOS).filter((passo) => botaoDoAviso(passo) !== null);

describe('Aviso da falha das regras: só no passo que as usa', () => {
  beforeEach(() => montar());
  afterEach(() => http.match(() => true));

  it.each(FALHAS)(
    'com a falha de %s, avisa só em %s e pede só essa lista de novo',
    (tipo, passo) => {
      const pedidos = pedidosDeRegras();
      expect(pedidos).toHaveLength(6);
      for (const pedido of pedidos) {
        if (pedido.request.params.get('tipo') === tipo)
          pedido.flush(null, { status: 500, statusText: 'Erro' });
        else pedido.flush(regrasDoTipo(pedido.request.params.get('tipo') ?? ''));
      }
      atualizar();
      expect(passosComAviso()).toEqual([passo]);
      // A Fórmula só oferece as três listas juntas; as dos outros passos não dependem dela.
      const semOpcoes = passo === 'Fórmula' ? Object.keys(LISTAS).slice(0, 3) : [tipo];
      expect(tiposComOpcoes()).toEqual(
        Object.keys(LISTAS).filter((lida) => !semOpcoes.includes(lida)),
      );

      botaoDoAviso(passo)?.click();
      atualizar();
      const repetidos = pedidosDeRegras();

      expect(repetidos.map((pedido) => pedido.request.params.get('tipo'))).toEqual([tipo]);
      repetidos[0].flush(regrasDoTipo(tipo));
      atualizar();
      expect(passosComAviso()).toEqual([]);
      expect(tiposComOpcoes()).toEqual(Object.keys(LISTAS));
    },
  );

  it('com as regras carregando, os avisos de espera dos passos não repetem id', () => {
    const ids = [...telas.values()].flatMap((tela) =>
      Array.from(
        (tela.nativeElement as HTMLElement).querySelectorAll('[id*="catalogos-carregando"]'),
        (elemento) => elemento.id,
      ),
    );

    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
