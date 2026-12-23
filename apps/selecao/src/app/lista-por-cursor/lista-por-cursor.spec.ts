import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  inscricoesDoProcessoRequest,
  type InscricaoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ListaPorCursor } from './lista-por-cursor';
import { FERNANDA, PROCESSO_ID } from '../features/inscricoes/inscricoes-do-processo.testing';

const ROTA = `/api/selecao/processos-seletivos/${PROCESSO_ID}/inscricoes`;
const PROXIMO = `<${ROTA}?cursor=PROXIMO&direction=next>; rel="next"`;

describe('ListaPorCursor', () => {
  let lista: ListaPorCursor<InscricaoDoProcessoDto>;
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
    lista = TestBed.runInInjectionContext(
      () =>
        new ListaPorCursor<InscricaoDoProcessoDto>({
          escopo: signal('processo'),
          pedido: (janela) => inscricoesDoProcessoRequest('', PROCESSO_ID, janela),
        }),
    );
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
});
