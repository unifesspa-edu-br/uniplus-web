import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import {
  botaoDeImportar,
  campoDaParte,
  escolherArquivo,
  escolherLeiaute,
  escolherParte,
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

describe('EscolhaDaParteComponent: ids que descrevem o campo da parte', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno', '2025', [], [ENVIO_EM_PARTES]);
  });

  afterEach(() => {
    tela.host.remove();
    controller
      .match((pedido) => pedido.url.endsWith('/conflitos'))
      .forEach((pedido) => pedido.flush([]));
    controller.verify();
  });

  function descritoPorDoCampo(): string | null {
    const campo = campoDaParte(tela);
    expect(campo).not.toBeNull();
    return campo?.getAttribute('aria-describedby') ?? null;
  }

  it('cita só o texto do último envio quando não há aviso nem recusa', () => {
    expect(descritoPorDoCampo()).toBe('notas-parte-retorno-envio');
  });

  it('cita o texto do envio e depois o aviso de falta da parte', () => {
    botaoDeImportar(tela).click();
    tela.fixture.detectChanges();

    expect(descritoPorDoCampo()).toBe('notas-parte-retorno-envio notas-parte-retorno-erro');
  });

  it('cita o texto do envio e depois a recusa da API ao campo', async () => {
    escolherParte(tela, 2);
    escolherLeiaute(tela);
    escolherArquivo(tela);
    botaoDeImportar(tela).click();
    const [corpo, opcoes] = recusaNoCampo();
    controller
      .expectOne((pedido) => pedido.method === 'POST' && pedido.url.startsWith(ROTA_EDICAO))
      .flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(descritoPorDoCampo()).toBe('notas-parte-retorno-envio notas-parte-retorno-recusa');
  });
});
