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
  selecionarEdicao,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';

const ENVIO = envioAoInep();
const ROTA = `${ROTA_EDICAO}/envios-ao-inep`;
const PARTE = `${ROTA}/${ENVIO.id}/partes/1/arquivo`;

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

  async function gerarEnvio(consultar: boolean): Promise<TestRequest> {
    capacidadesDaTela.set({
      ...SEM_CAPACIDADES,
      gerarEnvioAoInep: true,
      consultarEnviosDoInep: true,
    });
    tela = await abrirTela(controller);
    capacidadesDaTela.set({
      ...SEM_CAPACIDADES,
      gerarEnvioAoInep: true,
      consultarEnviosDoInep: consultar,
    });
    if (consultar) await escolherEdicao(controller, tela, 'envio');
    else selecionarEdicao(tela.host, 'envio', '2025');
    tela.fixture.detectChanges();
    tela.host.querySelector<HTMLButtonElement>('sel-envio-ao-inep button.btn--primary')?.click();
    return controller.expectOne(ROTA);
  }

  async function abrirGeracao(consultar: boolean): Promise<void> {
    const pedido = await gerarEnvio(consultar);
    pedido.flush(ENVIO, { status: 201, statusText: 'Created' });
    await tick();
    if (consultar) controller.expectOne(ROTA).flush([ENVIO]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  function baixar(): void {
    const botao = tela.host.querySelector<HTMLButtonElement>('sel-partes-do-envio button');
    expect(botao).not.toBeNull();
    botao?.click();
  }

  it('gera sem consulta e baixa a parte sem ler os envios', async () => {
    await abrirGeracao(false);
    expect(tela.host.querySelector('sel-historico-de-envios')).toBeNull();
    expect(tela.host.querySelectorAll('sel-partes-do-envio')).toHaveLength(1);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:parte');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    baixar();
    controller.expectOne(PARTE).flush('');
    await tick();
    controller.expectNone(ROTA);
  });

  it('gera com consulta e mostra as partes somente no histórico', async () => {
    await abrirGeracao(true);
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
    const pedido = await gerarEnvio(true);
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

  it('mostra a recusa sem consultar os envios', async () => {
    await abrirGeracao(false);
    baixar();
    controller.expectOne(PARTE).flush(
      JSON.stringify({
        type: 'about:blank',
        title: 'Recusa',
        status: 404,
        code: 'uniplus.selecao.notas_do_enem.parte_do_envio_nao_encontrada',
      }),
      {
        status: 404,
        statusText: 'Not Found',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('sel-partes-do-envio [role="alert"]')?.textContent).toContain(
      'equipe responsável',
    );
    controller.expectNone(ROTA);
  });
});
