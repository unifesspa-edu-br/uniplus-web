import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NotasDoEnemPage } from './notas-do-enem.page';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import {
  ROTA_EDICAO,
  abrirTela,
  escolherEdicao,
  providersDaTela,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';

describe('EnvioAoInepComponent: pedido de geração em voo', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  const botao = (): HTMLButtonElement => {
    const secao = tela.host.querySelector<HTMLElement>('sel-envio-ao-inep');
    const el = Array.from(secao?.querySelectorAll('button') ?? []).find((b) =>
      /envio/.test(b.textContent ?? ''),
    );
    if (el === undefined) throw new Error('O botão de envio não foi renderizado.');
    return el;
  };

  it('uma geração com pedido em voo não dispara outro pedido igual, nem a partir de um card novo', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');
    const notas = tela.fixture.debugElement.injector.get(NotasDoEnemDoProcesso);

    const iniciar = vi.spyOn(notas.pedidosDoEnvio, 'iniciar');
    botao().click();
    const pedido = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
    const identificador = iniciar.mock.calls[0][0];
    expect(notas.pedidosDoEnvio.emAndamento(identificador)).toBe(true);
    pedido.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller.expectOne((r) => r.method === 'GET').flush([]);
    await tela.fixture.whenStable();
    expect(notas.pedidosDoEnvio.emAndamento(identificador)).toBe(false);

    notas.pedidosDoEnvio.iniciar(identificador);
    botao().click();
    await tick();

    controller.expectNone(`${ROTA_EDICAO}/envios-ao-inep`);
  });
});
