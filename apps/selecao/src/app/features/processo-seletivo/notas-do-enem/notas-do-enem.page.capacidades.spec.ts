import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SEM_CAPACIDADES, type CapacidadesNaBanca } from '../../../acesso/capacidades-na-banca';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  TODAS_AS_CAPACIDADES,
  abrirTela,
  capacidadesDaTela,
  escolherEdicao,
  providersDaTela,
  ROTA_EDICAO,
  selecionarEdicao,
  tick,
} from './notas-do-enem.testing';
import { envioAoInep } from './envios-ao-inep.testing';

/** O que a tela oferece segue o que a banca concede à pessoa, ato a ato. */
describe('NotasDoEnemPage — capacidades na banca', () => {
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller
      .match((pedido) => pedido.url.endsWith('/conflitos'))
      .forEach((pedido) => pedido.flush([]));
    controller.verify();
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
  });

  async function abrirCom(capacidades: Partial<CapacidadesNaBanca>) {
    capacidadesDaTela.set({ ...SEM_CAPACIDADES, ...capacidades });
    return abrirTela(controller);
  }

  const titulos = (host: HTMLElement): string[] =>
    Array.from(host.querySelectorAll('h2'), (titulo) => titulo.textContent?.trim() ?? '');

  async function escolherRetorno(tela: Awaited<ReturnType<typeof abrirTela>>, envios: boolean) {
    selecionarEdicao(tela.host, 'retorno', '2025');
    controller.expectOne(`${ROTA_EDICAO}/lotes-de-notas`).flush([]);
    if (envios) controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([envioAoInep()]);
    else controller.expectNone(`${ROTA_EDICAO}/envios-ao-inep`);
    tela.fixture.detectChanges();
    await tick();
    controller.expectOne((r) => r.url === `${ROTA_EDICAO}/inscricoes-ainda-sem-linha`).flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  it('permite importar e consultar os históricos', async () => {
    const tela = await abrirCom({
      importarRetornoDoInep: true,
      consultarEnviosDoInep: true,
      consultarRetornoDoInep: true,
    });
    await escolherRetorno(tela, true);
    expect(
      tela.host
        .querySelector<HTMLButtonElement>('sel-importacao-de-notas button.btn--primary')
        ?.getAttribute('aria-disabled'),
    ).toBeNull();
    expect(tela.host.querySelector('sel-historico-de-importacoes')).not.toBeNull();
  });

  it('permite importar sem consultar o retorno', async () => {
    const tela = await abrirCom({ importarRetornoDoInep: true, consultarEnviosDoInep: true });
    selecionarEdicao(tela.host, 'retorno', '2025');
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([envioAoInep()]);
    controller.expectNone(`${ROTA_EDICAO}/lotes-de-notas`);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(tela.host.textContent).toContain('Importar notas');
    expect(tela.host.querySelector('sel-historico-de-importacoes')).toBeNull();
  });

  it('mostra o aviso e o histórico quando não pode consultar envios', async () => {
    const tela = await abrirCom({ importarRetornoDoInep: true, consultarRetornoDoInep: true });
    await escolherRetorno(tela, false);
    expect(tela.host.textContent).toContain('Importação indisponível para o seu acesso');
    expect(tela.host.querySelector('ui-file-upload')).toBeNull();
    expect(tela.host.querySelector('sel-historico-de-importacoes')).not.toBeNull();
  });

  it('mostra apenas o aviso quando só pode importar', async () => {
    const { host } = await abrirCom({ importarRetornoDoInep: true });
    expect(host.textContent).toContain('Importação indisponível para o seu acesso');
    expect(host.querySelector('sel-seletor-de-edicao')).toBeNull();
    expect(host.querySelector('ui-file-upload')).toBeNull();
  });

  it('não apresenta importação para quem só consulta envios', async () => {
    const { host } = await abrirCom({ consultarEnviosDoInep: true });
    expect(host.querySelector('sel-importacao-de-notas')).toBeNull();
  });

  it('a presidência vê o envio e a importação com tudo o que opera, sem os históricos', async () => {
    const { host } = await abrirCom({ gerarEnvioAoInep: true, importarRetornoDoInep: true });

    expect(titulos(host)).toEqual(['Enviar CPFs ao INEP', 'Importar o retorno do INEP']);
    expect(host.textContent).toContain('Gerar envio');
    expect(host.textContent).not.toContain('Importar notas');
    expect(host.textContent).toContain('Importação indisponível para o seu acesso');
    expect(host.querySelector('sel-historico-de-envios')).toBeNull();
    expect(host.querySelector('sel-historico-de-importacoes')).toBeNull();
  });

  it('quem só consulta vê os históricos, sem leiaute, arquivo nem botões que operam', async () => {
    const { host, fixture } = await abrirCom({
      consultarRetornoDoInep: true,
      consultarEnviosDoInep: true,
    });
    await escolherEdicao(controller, { host, fixture }, 'envio');
    await escolherEdicao(controller, { host, fixture }, 'retorno');

    expect(titulos(host)).toEqual(['Envios ao INEP', 'Retorno do INEP importado']);
    expect(host.textContent).not.toContain('Importação indisponível para o seu acesso');
    expect(host.querySelector('sel-historico-de-envios')).not.toBeNull();
    expect(host.querySelector('sel-historico-de-importacoes')).not.toBeNull();
    expect(host.querySelector('sel-seletor-de-leiaute')).toBeNull();
    expect(host.querySelector('ui-file-upload')).toBeNull();
    expect(host.querySelector('button.btn--primary')).toBeNull();
    expect(host.querySelector('sel-orientacoes-do-enem')).toBeNull();
  });

  it('quem só consulta o retorno não vê o cartão do envio', async () => {
    const tela = await abrirCom({ consultarRetornoDoInep: true });
    await escolherRetorno(tela, false);
    const { host } = tela;

    expect(titulos(host)).toEqual(['Retorno do INEP importado']);
    expect(host.textContent).not.toContain('Importação indisponível para o seu acesso');
    expect(host.querySelector('sel-envio-ao-inep')).toBeNull();
  });

  it('quem só resolve vê o cartão sem formulários nem consulta de lotes', async () => {
    const { host } = await abrirCom({ resolverConflitoDoInep: true });
    expect(host.querySelector('sel-importacao-de-notas')).not.toBeNull();
    expect(host.querySelector('sel-envio-ao-inep')).toBeNull();
    expect(host.querySelector('ui-file-upload')).toBeNull();
    expect(host.querySelector('sel-seletor-de-leiaute')).toBeNull();
    controller.expectNone(`${ROTA_EDICAO}/lotes-de-notas`);
  });

  it('quem só gera o envio não vê o cartão da importação', async () => {
    const { host } = await abrirCom({ gerarEnvioAoInep: true });

    expect(titulos(host)).toEqual(['Enviar CPFs ao INEP']);
    expect(host.querySelector('sel-importacao-de-notas')).toBeNull();
  });

  it('sem nenhuma capacidade, nenhum cartão aparece', async () => {
    const { host } = await abrirCom({});

    expect(host.querySelector('sel-envio-ao-inep')).toBeNull();
    expect(host.querySelector('sel-importacao-de-notas')).toBeNull();
    controller.expectNone((pedido) => /\/(conflitos|lotes-de-notas)(\/|$)/.test(pedido.url));
  });
});
