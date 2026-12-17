import { afterEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { atualizar, concedida, configurar, ROTA } from './inscricoes-ainda-sem-linha.testing';

describe('Acesso às inscrições ainda sem linha', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('nega sem fazer pedido', async () => {
    const { fixture, controller } = configurar();
    concedida.set(false);
    await atualizar(fixture);
    controller.expectNone(() => true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Acesso negado');
    controller.verify();
  });
  it('mostra acesso negado para recusa da API', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller
      .expectOne((r) => r.url === ROTA)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    await atualizar(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Acesso negado');
    controller.verify();
  });
});
