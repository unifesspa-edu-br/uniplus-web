import { afterEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { FERNANDA } from '../../inscricoes/inscricoes-do-processo.testing';
import {
  atualizar,
  avancarPagina,
  conferirReinicio,
  configurar,
  responderPrimeiraPagina,
  ROTA,
} from './inscricoes-ainda-sem-linha.testing';

describe('Paginação das inscrições ainda sem linha', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('navega para a próxima página e conserva o total', async () => {
    const contexto = configurar();
    await responderPrimeiraPagina(contexto);
    contexto.fixture.componentInstance.lista.proximaPagina();
    await atualizar(contexto.fixture);
    const pedido = contexto.controller.expectOne((r) => r.url === ROTA);
    expect(pedido.request.params.get('direction')).toBe('next');
    expect(pedido.request.params.has('limit')).toBe(false);
    pedido.flush([FERNANDA]);
    await atualizar(contexto.fixture);
    expect((contexto.fixture.nativeElement as HTMLElement).textContent).toContain(
      'Total de inscrições: 2',
    );
    contexto.controller.verify();
  });
  it('volta à página anterior e recomeça na primeira', async () => {
    const contexto = configurar();
    await responderPrimeiraPagina(contexto);
    await avancarPagina(contexto);
    contexto.fixture.componentInstance.lista.paginaAnterior();
    await atualizar(contexto.fixture);
    const anterior = contexto.controller.expectOne((r) => r.url === ROTA);
    expect(anterior.request.params.get('direction')).toBe('prev');
    expect(anterior.request.params.has('limit')).toBe(false);
    anterior.flush([FERNANDA]);
    await atualizar(contexto.fixture);
    await conferirReinicio(contexto);
    contexto.controller.verify();
  });
  it('avisa quando o cursor expirado leva à primeira página', async () => {
    const contexto = configurar();
    await responderPrimeiraPagina(contexto);
    contexto.fixture.componentInstance.lista.proximaPagina();
    await atualizar(contexto.fixture);
    contexto.controller
      .expectOne((r) => r.url === ROTA)
      .flush({ code: 'uniplus.cursor.expirado', status: 410 }, { status: 410, statusText: 'Gone' });
    await atualizar(contexto.fixture);
    contexto.controller
      .expectOne((r) => r.url === ROTA && !r.params.has('cursor'))
      .flush([FERNANDA]);
    await atualizar(contexto.fixture);
    expect((contexto.fixture.nativeElement as HTMLElement).textContent).toContain(
      'A lista voltou à primeira página',
    );
    contexto.controller.verify();
  });
});
