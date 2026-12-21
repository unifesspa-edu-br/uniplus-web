import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { NotasDoEnemPage } from './notas-do-enem.page';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import {
  PROCESSO_ID,
  abrirTela,
  processo,
  providersDaTela,
  responderALeituraInicial,
} from './notas-do-enem.testing';

describe('NotasDoEnemDoProcesso: chaves de idempotência do envio', () => {
  let controller: HttpTestingController;
  let notas: NotasDoEnemDoProcesso;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    const { fixture } = await abrirTela(controller, processo());
    notas = fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
  });

  afterEach(() => controller.verify());

  it('a chave de uma geração incerta sobrevive à abertura de outro processo', async () => {
    const chave = notas.pedidosDoEnvio.chaveDe('processo|etapa|2025|leiaute');

    const abertura = notas.abrir(PROCESSO_ID);
    await responderALeituraInicial(controller, processo(), {}, null);
    await abertura;

    expect(notas.pedidosDoEnvio.chaveDe('processo|etapa|2025|leiaute')).toBe(chave);
  });
});
