import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  abrirTela,
  escolherEdicao,
  providersDaTela,
  type TelaAberta,
} from './notas-do-enem.testing';

describe('HistoricoDeEnviosComponent: acessibilidade', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    tela.host.remove();
    controller.verify();
  });

  it('o histórico com as partes do último envio não tem violações e as tabelas têm legenda', async () => {
    tela = await abrirTela(controller);
    const envio = envioAoInep({ partes: [parteDoEnvio(1), parteDoEnvio(2, { totalDeCpfs: 1 })] });
    await escolherEdicao(controller, tela, 'envio', '2025', [envio]);
    document.body.append(tela.host);
    const historico = tela.host.querySelector<HTMLElement>('sel-historico-de-envios');
    if (historico === null) throw new Error('O histórico de envios não foi renderizado.');

    const resultado = await axe.run(historico, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations).toEqual([]);
    expect(historico.querySelectorAll('table > caption').length).toBe(2);
  });
});
