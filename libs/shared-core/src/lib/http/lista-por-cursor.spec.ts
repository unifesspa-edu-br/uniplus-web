import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ApiResult } from './api-result';
import { apiResultInterceptor } from './api-result.interceptor';
import { ListaPorCursor } from './lista-por-cursor';

interface Item {
  readonly id: string;
}

const FERNANDA: Item = { id: 'fernanda' };
const ROTA = '/api/itens';
const PROXIMO = `<${ROTA}?cursor=PROXIMO&direction=next>; rel="next"`;
const NOS_DOIS_SENTIDOS = `${PROXIMO}, <${ROTA}?cursor=ANTERIOR&direction=prev>; rel="prev"`;

function preenchidos(janela: object): Record<string, string | number> {
  return Object.fromEntries(Object.entries(janela).filter(([, valor]) => valor !== undefined));
}

const PELO_ENDERECO = () => ({
  pedido: (janela: object) => ({ url: ROTA, params: preenchidos(janela) }),
});

/** O POST que só consulta, por um método do cliente. */
const PELO_CLIENTE = () => {
  const cliente = TestBed.inject(HttpClient);
  return {
    consulta: (janela: object) =>
      cliente.post<ApiResult<readonly Item[]>>(ROTA, null, { params: preenchidos(janela) }),
  };
};

describe.each([
  { forma: 'pelo endereço', leitura: PELO_ENDERECO },
  { forma: 'pelo método do cliente', leitura: PELO_CLIENTE },
])('ListaPorCursor $forma', ({ leitura }) => {
  let lista: ListaPorCursor<Item>;
  let http: HttpTestingController;
  const propagar = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
  };
  const pedido = () => http.expectOne((requisicao) => requisicao.url === ROTA);

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const entrada = { escopo: signal('processo'), ...leitura() };
    lista = TestBed.runInInjectionContext(() => new ListaPorCursor<Item>(entrada));
    await propagar();
  });
  afterEach(() => http.verify());

  it('mantém o total da primeira página ao navegar com cursor', async () => {
    pedido().flush([FERNANDA], { headers: { Link: PROXIMO, 'X-Total-Count': '123' } });
    await propagar();
    expect(lista.total()).toBe(123);
    lista.proximaPagina();
    await propagar();
    pedido().flush([FERNANDA], { headers: { 'X-Total-Count': '1' } });
    await propagar();
    expect(lista.total()).toBe(123);
  });

  it('só diz que ficou sem linhas na página seguinte que volta vazia', async () => {
    pedido().flush([], { headers: { Link: PROXIMO } });
    await propagar();
    expect(lista.ficouSemLinhas()).toBe(false);
    lista.proximaPagina();
    await propagar();
    pedido().flush([]);
    await propagar();
    expect(lista.ficouSemLinhas()).toBe(true);
  });

  it('deixa o total nulo quando o cabeçalho falta', async () => {
    pedido().flush([FERNANDA]);
    await propagar();
    expect(lista.total()).toBeNull();
  });

  it('repete a página após falha', async () => {
    pedido().flush({}, { status: 500, statusText: 'Erro' });
    await propagar();
    expect(lista.situacao().estado).toBe('falha');
    expect(lista.tentarNovamente()).toBe(true);
    await propagar();
    pedido().flush([FERNANDA]);
    await propagar();
    expect(lista.itens()).toHaveLength(1);
  });

  it('recomeça quando o cursor expira', async () => {
    pedido().flush([FERNANDA], { headers: { Link: PROXIMO } });
    await propagar();
    lista.proximaPagina();
    await propagar();
    pedido().flush(
      { code: 'uniplus.cursor.expirado', status: 410 },
      { status: 410, statusText: 'Gone' },
    );
    await propagar();
    const primeira = pedido();
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([]);
    await propagar();
    expect(lista.recomecou()).toBe(true);
  });

  it('relê a primeira página ao recomeçar nela', async () => {
    pedido().flush([FERNANDA]);
    await propagar();
    lista.recomecar();
    await propagar();
    const primeira = pedido();
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([]);
    await propagar();
    expect(lista.itens()).toHaveLength(0);
  });

  it('reinicia a primeira leitura ainda em andamento', async () => {
    const leituraAnterior = pedido();
    lista.recomecar();
    await propagar();
    const novaLeitura = pedido();
    expect(leituraAnterior.cancelled).toBe(true);
    novaLeitura.flush([FERNANDA]);
    await propagar();
    expect(lista.itens()).toEqual([FERNANDA]);
  });

  it('mantém a página retida ao reiniciar uma releitura em andamento', async () => {
    pedido().flush([FERNANDA]);
    await propagar();
    expect(lista.itens()).toEqual([FERNANDA]);
    lista.recomecar();
    await propagar();
    const leituraAnterior = pedido();
    lista.recomecar();
    await propagar();
    expect(leituraAnterior.cancelled).toBe(true);
    expect(lista.itens()).toEqual([FERNANDA]);
    pedido().flush([]);
    await propagar();
    expect(lista.itens()).toEqual([]);
  });

  it('relê a página em tela cancelando a leitura que já estava em andamento', async () => {
    pedido().flush([FERNANDA], { headers: { Link: PROXIMO } });
    await propagar();
    lista.proximaPagina();
    await propagar();
    const anterior = pedido();

    lista.reler();
    await propagar();

    const nova = pedido();
    expect(anterior.cancelled).toBe(true);
    expect(nova.request.params.toString()).toBe(anterior.request.params.toString());
    nova.flush([FERNANDA]);
  });

  describe.each([
    ['«Próximo»', () => lista.proximaPagina()],
    ['«Anterior»', () => lista.paginaAnterior()],
  ])('segundo clique em %s', (_botao, navegar) => {
    beforeEach(async () => {
      pedido().flush([FERNANDA], { headers: { Link: NOS_DOIS_SENTIDOS } });
      await propagar();
      navegar();
      await propagar();
    });

    it('não cancela a leitura em andamento nem envia outra', async () => {
      const emAndamento = pedido();

      navegar();
      await propagar();

      expect(emAndamento.cancelled).toBe(false);
      http.expectNone((requisicao) => requisicao.url === ROTA);
      emAndamento.flush([FERNANDA]);
    });

    it('volta a pedir a página depois de uma falha', async () => {
      const falhou = pedido();
      falhou.flush({}, { status: 500, statusText: 'Erro' });
      await propagar();

      navegar();
      await propagar();

      const repetido = pedido();
      expect(repetido.request.params.toString()).toBe(falhou.request.params.toString());
      repetido.flush([FERNANDA]);
    });

    it('trocar a quantidade por página cancela a leitura e volta à primeira', async () => {
      const emAndamento = pedido();

      lista.trocarLimite(10);
      await propagar();

      const primeira = pedido();
      expect(emAndamento.cancelled).toBe(true);
      expect(primeira.request.params.has('cursor')).toBe(false);
      expect(primeira.request.params.get('limit')).toBe('10');
      primeira.flush([FERNANDA]);
    });
  });
});
