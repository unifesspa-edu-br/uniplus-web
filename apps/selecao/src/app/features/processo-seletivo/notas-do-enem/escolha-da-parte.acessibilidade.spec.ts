import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import {
  botaoDeImportar,
  campoDaParte,
  escolherArquivo,
  escolherLeiaute,
  escolherParte,
  secaoDaImportacao,
} from './importacao-de-notas.tela.testing';
import { ID_DO_PEDIDO, respostaDeProblema } from './importacao-de-notas.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  ROTA_EDICAO,
  abrirTela,
  escolherEdicao,
  providersDaTela,
  type TelaAberta,
} from './notas-do-enem.testing';

const ENVIO_EM_PARTES = envioAoInep({
  partes: [parteDoEnvio(1, { recebidoEm: ['2026-10-27T15:00:00Z'] }), parteDoEnvio(2)],
});

function recusaNoCampo(): [string, object] {
  const codigo = 'uniplus.selecao.notas_do_enem.parte_do_envio_nao_informada';
  return respostaDeProblema(422, {
    type: `https://api.exemplo.test/erros/${codigo}`,
    title: 'Recusa',
    status: 422,
    code: codigo,
    errors: [{ field: 'numeroDaParte', code: codigo, message: 'Mensagem do campo.' }],
    traceId: ID_DO_PEDIDO,
  });
}

describe('EscolhaDaParteComponent: acessibilidade', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    tela.host.remove();
    controller
      .match((pedido) => pedido.url.endsWith('/conflitos'))
      .forEach((pedido) => pedido.flush([]));
    controller.verify();
  });

  async function abrirComEnvios(envios: readonly object[]): Promise<HTMLElement> {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno', '2025', [], envios);
    document.body.append(tela.host);
    const bloco = secaoDaImportacao(tela).querySelector<HTMLElement>('sel-escolha-da-parte');
    if (bloco === null) throw new Error('A escolha da parte não foi renderizada.');
    return bloco;
  }

  async function violacoesDe(raiz: HTMLElement): Promise<readonly axe.Result[]> {
    const resultado = await axe.run(raiz, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    return resultado.violations;
  }

  it('o campo da parte não tem violações e tem rótulo e descrição', async () => {
    const bloco = await abrirComEnvios([ENVIO_EM_PARTES]);

    expect(await violacoesDe(bloco)).toEqual([]);
    expect(bloco.querySelector('label[for="notas-parte-retorno"]')?.textContent?.trim()).toBe(
      'Parte do envio',
    );
    expect(campoDaParte(tela)?.getAttribute('aria-describedby')).toBe('notas-parte-retorno-envio');
  });

  it('com o aviso de falta, o campo fica inválido e o aviso o descreve, sem violações', async () => {
    const bloco = await abrirComEnvios([ENVIO_EM_PARTES]);

    botaoDeImportar(tela).click();
    tela.fixture.detectChanges();

    expect(await violacoesDe(bloco)).toEqual([]);
    expect(campoDaParte(tela)?.getAttribute('aria-invalid')).toBe('true');
    expect(campoDaParte(tela)?.getAttribute('aria-describedby')).toContain(
      'notas-parte-retorno-erro',
    );
  });

  it('com a recusa da API junto do campo, o campo é descrito por ela, sem violações', async () => {
    const bloco = await abrirComEnvios([ENVIO_EM_PARTES]);
    escolherParte(tela, 2);
    escolherLeiaute(tela);
    escolherArquivo(tela);

    botaoDeImportar(tela).click();
    const [corpo, opcoes] = recusaNoCampo();
    controller.expectOne(`${ROTA_EDICAO}/lotes-de-notas`).flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(bloco.querySelector('#notas-parte-retorno-recusa')?.textContent).toContain(
      'Mensagem do campo.',
    );
    expect(campoDaParte(tela)?.getAttribute('aria-describedby')).toContain(
      'notas-parte-retorno-recusa',
    );
    expect(await violacoesDe(bloco)).toEqual([]);
  });
});
