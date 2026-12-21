import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { envioAoInep } from './envios-ao-inep.testing';
import { respostaDeProblema } from './importacao-de-notas.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  ROTA_EDICAO,
  TODAS_AS_CAPACIDADES,
  abrirTela,
  capacidadesDaTela,
  escolherEdicao,
  providersDaTela,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';

const ENVIO = envioAoInep();
const ROTA = `${ROTA_EDICAO}/envios-ao-inep`;

describe('Partes do envio e capacidades', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
    vi.restoreAllMocks();
  });

  async function gerarEnvio(): Promise<TestRequest> {
    capacidadesDaTela.set({
      ...SEM_CAPACIDADES,
      gerarEnvioAoInep: true,
      consultarEnviosDoInep: true,
    });
    tela = await abrirTela(controller);
    capacidadesDaTela.set({
      ...SEM_CAPACIDADES,
      gerarEnvioAoInep: true,
      consultarEnviosDoInep: true,
    });
    await escolherEdicao(controller, tela, 'envio');
    tela.fixture.detectChanges();
    tela.host.querySelector<HTMLButtonElement>('sel-envio-ao-inep button.btn--primary')?.click();
    return controller.expectOne(ROTA);
  }

  async function abrirGeracao(): Promise<void> {
    const pedido = await gerarEnvio();
    pedido.flush(ENVIO, { status: 201, statusText: 'Created' });
    await tick();
    controller.expectOne(ROTA).flush([ENVIO]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  it('gera com consulta e mostra as partes somente no histórico', async () => {
    await abrirGeracao();
    expect(tela.host.querySelectorAll('sel-partes-do-envio')).toHaveLength(1);
    expect(tela.host.querySelector('sel-historico-de-envios sel-partes-do-envio')).not.toBeNull();
  });

  it('quem só consulta vê as informações sem a ação', async () => {
    capacidadesDaTela.set({ ...SEM_CAPACIDADES, consultarEnviosDoInep: true });
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio', '2025', [ENVIO]);
    const partes = tela.host.querySelector('sel-partes-do-envio');
    expect(partes?.textContent).toContain('Parte');
    expect(partes?.textContent).toContain('CPFs');
    expect(partes?.textContent).toContain('Retorno');
    expect(partes?.textContent).not.toContain('Ação');
    expect(partes?.querySelector('button')).toBeNull();
  });

  it('mostra a recusa de falta de permissão ao gerar o envio', async () => {
    const pedido = await gerarEnvio();
    const [corpo, opcoes] = respostaDeProblema(403, {
      type: 'about:blank',
      title: 'Recusa',
      status: 403,
      code: 'uniplus.auth.forbidden',
    });
    pedido.flush(corpo, opcoes);
    await tick();
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    const alerta = tela.host.querySelector('sel-envio-ao-inep [role="alert"]');
    expect(alerta?.textContent).toContain('equipe responsável');
    expect(document.activeElement).toBe(alerta);
    expect(tela.host.querySelector('sel-partes-do-envio')).toBeNull();
    expect(tela.host.textContent).not.toContain('Envio gerado');
    controller.expectNone(ROTA);
  });
});
