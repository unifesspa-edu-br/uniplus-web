import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CenarioDaListaDeInscricoes } from './inscricao-lista.page.testing';

describe('manifestação de interesse na lista de inscrições', () => {
  let cenario: CenarioDaListaDeInscricoes;

  beforeEach(() => {
    cenario = CenarioDaListaDeInscricoes.preparar();
  });

  afterEach(() => cenario.restaurar());

  it('consulta só as inscrições enviadas, uma leitura para cada uma', async () => {
    await cenario.carregar();

    const consultados = TestBed.inject(HttpTestingController)
      .match((pedido) => pedido.url.endsWith('/inscricao/manifestacao-de-interesse'))
      .map((pedido) => pedido.request.url.split('/').at(-3));
    expect(consultados).toEqual(['p2', 'p3']);
  });
});
