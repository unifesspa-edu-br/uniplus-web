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
} from './notas-do-enem.testing';

/** O que a tela oferece segue o que a banca concede à pessoa, ato a ato. */
describe('NotasDoEnemPage — capacidades na banca', () => {
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
  });

  async function abrirCom(capacidades: Partial<CapacidadesNaBanca>) {
    capacidadesDaTela.set({ ...SEM_CAPACIDADES, ...capacidades });
    return abrirTela(controller);
  }

  const titulos = (host: HTMLElement): string[] =>
    Array.from(host.querySelectorAll('h2'), (titulo) => titulo.textContent?.trim() ?? '');

  it('a presidência vê o envio e a importação com tudo o que opera, sem os históricos', async () => {
    const { host } = await abrirCom({ gerarEnvioAoInep: true, importarRetornoDoInep: true });

    expect(titulos(host)).toEqual(['Enviar CPFs ao INEP', 'Importar o retorno do INEP']);
    expect(host.textContent).toContain('Gerar envio');
    expect(host.textContent).toContain('Importar notas');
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
    expect(host.querySelector('sel-historico-de-envios')).not.toBeNull();
    expect(host.querySelector('sel-historico-de-importacoes')).not.toBeNull();
    expect(host.querySelector('sel-seletor-de-leiaute')).toBeNull();
    expect(host.querySelector('ui-file-upload')).toBeNull();
    expect(host.querySelector('button.btn--primary')).toBeNull();
    expect(host.querySelector('sel-orientacoes-do-enem')).toBeNull();
  });

  it('quem só consulta o retorno não vê o cartão do envio', async () => {
    const { host } = await abrirCom({ consultarRetornoDoInep: true });

    expect(titulos(host)).toEqual(['Retorno do INEP importado']);
    expect(host.querySelector('sel-envio-ao-inep')).toBeNull();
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
  });
});
