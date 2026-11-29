import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  ModalidadeDto,
  OperadorCodigo,
} from '@uniplus/shared-data/configuracao';
import { expect } from 'vitest';
import { CATALOGO } from './catalogo-de-fatos.fixture';
import { COMPOSICOES, NATUREZAS, REGRAS } from './modalidades-tabela.testing';
import { ModalidadesListPage } from './modalidades-list.page';
import { BASE, URL, URL_CATALOGO, modalidade } from './modalidades-de-teste.testing';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';

/** V retira suas vagas de AC e remaneja para AC (referencia AC como origem e destino). */
export const V = modalidade({
  id: 'id-v',
  codigo: 'V',
  nome: 'Modalidade de teste V',
  legalFixa: false,
  descricao: 'PcD ampla concorrência',
  naturezaLegal: NATUREZAS.acao,
  composicaoVagas: COMPOSICOES.retirada,
  composicaoOrigem: 'AC',
  remanejamento: { regra: REGRAS.destino, destino: 'AC', par: null, fallback: null },
  regraDeAplicabilidade: [
    [
      { fato: 'ESCOLA_PUBLICA', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true },
      {
        fato: 'COR_RACA',
        operador: valorDeTeste(OperadorCodigo.ALGUM_DE),
        valor: ['PRETA', 'INDIGENA'],
      },
    ],
    [{ fato: 'COR_RACA', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: 'PARDA' }],
  ],
});

function configurarModuloDaLista(): void {
  TestBed.configureTestingModule({
    imports: [ModalidadesListPage],
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([{ path: 'modalidades', children: [] }]),
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
    ],
  });
}

/** A página da lista de modalidades montada no TestBed, com o servidor simulado. */
export class PaginaDaListaDeModalidades {
  readonly fixture: ComponentFixture<ModalidadesListPage>;
  readonly component: ModalidadesListPage;
  readonly controller: HttpTestingController;
  private readonly appRef: ApplicationRef;

  constructor() {
    configurarModuloDaLista();
    this.fixture = TestBed.createComponent(ModalidadesListPage);
    this.component = this.fixture.componentInstance;
    this.controller = TestBed.inject(HttpTestingController);
    this.appRef = TestBed.inject(ApplicationRef);
    this.fixture.detectChanges();
    this.controller
      .expectOne(`${BASE}/api/configuracao/vocabularios/naturezas-legais`)
      .flush(Object.values(NATUREZAS));
  }

  verificar(): void {
    this.controller.verify();
  }

  async propagate(): Promise<void> {
    await Promise.resolve();
    this.appRef.tick();
  }

  /** O pedido da primeira página da lista (50 por vez). */
  pedidoDaLista(): TestRequest {
    const req = this.controller.expectOne(
      (r) => r.url === URL && r.params.get('limit') === '50' && r.params.get('cursor') === null,
    );
    expect(req.request.params.get('limit')).toBe('50');
    return req;
  }

  /** O pedido da primeira página do catálogo inteiro (100 por vez). */
  pedidoDoCatalogo(): TestRequest {
    return this.controller.expectOne(
      (r) => r.url === URL && r.params.get('limit') === '100' && r.params.get('cursor') === null,
    );
  }

  /** Responde a leitura dos fatos das regras, que a tela faz à parte. */
  flushFatos(): void {
    for (const fatos of this.controller.match(URL_CATALOGO)) fatos.flush(CATALOGO);
  }

  /** A lista traz a primeira página; o catálogo inteiro, por padrão, traz as mesmas modalidades. */
  async flushLista(
    itens: readonly ModalidadeDto[],
    catalogo: readonly ModalidadeDto[] = itens,
  ): Promise<void> {
    this.pedidoDaLista().flush(itens);
    this.pedidoDoCatalogo().flush(catalogo);
    this.flushFatos();
    await this.propagate();
  }

  /** A lista traz a primeira página; o catálogo vem em duas páginas, com o cursor no cabeçalho `Link`. */
  async flushEmDuasPaginas(
    primeira: readonly ModalidadeDto[],
    segunda: readonly ModalidadeDto[],
  ): Promise<void> {
    this.pedidoDaLista().flush(primeira);
    this.pedidoDoCatalogo().flush(primeira, {
      headers: { Link: `<${URL}?cursor=c2&direction=next>; rel="next"` },
    });
    await this.propagate();
    const pedidoDaSegunda = this.controller.expectOne((r) => r.params.get('cursor') === 'c2');
    expect(pedidoDaSegunda.request.params.get('direction')).toBe('next');
    pedidoDaSegunda.flush(segunda);
    this.flushFatos();
    await this.propagate();
  }
}
