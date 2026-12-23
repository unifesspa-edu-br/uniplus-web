import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  ETAPA_ID,
  ROTA_PROCESSO,
  TODAS_AS_CAPACIDADES,
  abrirTela,
  capacidadesDaTela,
  providersDaTelaCompleta,
} from './notas-do-enem.testing';

const ROTA_DA_SITUACAO = `${ROTA_PROCESSO}/etapas/${ETAPA_ID}/confirmacoes-da-importacao-das-notas`;

describe('NotasDoEnemPage: fim da importação', () => {
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NotasDoEnemPage],
      providers: providersDaTelaCompleta(),
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
  });

  it('consulta a situação da etapa para quem consulta o retorno', async () => {
    const { host } = await abrirTela(controller);

    controller.expectOne(ROTA_DA_SITUACAO);
    expect(host.querySelector('sel-fim-da-importacao h2')?.textContent).toBe('Fim da importação');
  });

  it('sem essa permissão, não mostra a seção nem consulta', async () => {
    capacidadesDaTela.set({ ...TODAS_AS_CAPACIDADES, consultarRetornoDoInep: false });

    const { host } = await abrirTela(controller);

    expect(host.querySelector('sel-fim-da-importacao')).toBeNull();
  });
});
