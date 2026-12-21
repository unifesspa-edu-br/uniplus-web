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
  secaoDaImportacao,
} from './importacao-de-notas.tela.testing';
import { ID_DO_PEDIDO, importacao, respostaDeProblema } from './importacao-de-notas.testing';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  ROTA_EDICAO,
  abrirTela,
  escolherEdicao,
  providersDaTela,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';

const ROTA_LOTES = `${ROTA_EDICAO}/lotes-de-notas`;
const ROTA_ENVIOS = `${ROTA_EDICAO}/envios-ao-inep`;
const NS = 'uniplus.selecao.notas_do_enem.';
const BASE_DAS_PAGINAS = 'https://api.exemplo.test/erros/';

const ENVIO_ANTIGO = envioAoInep({
  id: '01960000-0000-7000-0000-000000000610',
  geradoEm: '2026-10-01T12:00:00Z',
  partes: [parteDoEnvio(1)],
});
const ENVIO_ATUAL = envioAoInep({
  id: '01960000-0000-7000-0000-000000000611',
  geradoEm: '2026-10-26T12:00:00Z',
  partes: [parteDoEnvio(1), parteDoEnvio(2), parteDoEnvio(3, { totalDeCpfs: 1 })],
});
const ENVIO_MAIS_NOVO = envioAoInep({
  id: '01960000-0000-7000-0000-000000000612',
  geradoEm: '2026-11-02T12:00:00Z',
  partes: [parteDoEnvio(1), parteDoEnvio(2)],
});

function recusaNoCampo(status: number, codigo: string, campo: string): [string, object] {
  return respostaDeProblema(status, {
    type: `${BASE_DAS_PAGINAS}${NS}${codigo}`,
    title: 'Recusa da API',
    status,
    code: `${NS}${codigo}`,
    errors: [{ field: campo, code: `${NS}${codigo}`, message: 'Mensagem do campo.' }],
    traceId: ID_DO_PEDIDO,
  });
}

describe('ImportacaoDeNotasComponent: parte do envio', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller
      .match((pedido) => pedido.url.endsWith('/conflitos'))
      .forEach((pedido) => pedido.flush([]));
    controller.verify();
  });

  const textoDaSecao = (): string => secaoDaImportacao(tela).textContent ?? '';

  async function abrirComEnvios(envios: readonly object[]): Promise<void> {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno', '2025', [], envios);
  }

  async function responderReleituras(enviosDoRetorno: readonly object[]): Promise<void> {
    await tick();
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush(enviosDoRetorno);
    tela.fixture.detectChanges();
    await tick();
    controller.expectOne((r) => r.url.endsWith('/inscricoes-ainda-sem-linha')).flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  function importarParte(numero: number): void {
    escolherParte(tela, numero);
    escolherLeiaute(tela);
    escolherArquivo(tela);
    botaoDeImportar(tela).click();
  }

  it('envia o envio em tela e o número da parte escolhida', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);

    importarParte(2);

    const pedido = controller.expectOne(ROTA_LOTES);
    const corpo = pedido.request.body as FormData;
    expect(corpo.get('envioId')).toBe(ENVIO_ATUAL.id);
    expect(corpo.get('numeroDaParte')).toBe('2');
    pedido.flush(importacao(), { status: 201, statusText: 'Created' });
    await responderReleituras([ENVIO_ATUAL]);
  });

  it('o envio em tela é o gerado por último, qualquer que seja a ordem da lista', async () => {
    await abrirComEnvios([ENVIO_ANTIGO, ENVIO_ATUAL]);

    importarParte(3);

    const pedido = controller.expectOne(ROTA_LOTES);
    expect((pedido.request.body as FormData).get('envioId')).toBe(ENVIO_ATUAL.id);
    pedido.flush(importacao(), { status: 201, statusText: 'Created' });
    await responderReleituras([ENVIO_ANTIGO, ENVIO_ATUAL]);
  });

  it('sem nada escolhido, avisa a parte, o leiaute e o arquivo, nessa ordem, e foca a parte', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);

    botaoDeImportar(tela).click();
    tela.fixture.detectChanges();

    controller.expectNone((r) => r.method === 'POST');
    const mensagens = [
      'Escolha a parte do envio a que o arquivo responde.',
      'Escolha o leiaute do arquivo de retorno.',
      'Escolha o arquivo de retorno do INEP.',
    ];
    expect(mensagens.map((m) => textoDaSecao().indexOf(m))).toEqual(
      [...mensagens.map((m) => textoDaSecao().indexOf(m))].sort((a, b) => a - b),
    );
    expect(mensagens.every((m) => textoDaSecao().includes(m))).toBe(true);
    expect(document.activeElement).toBe(campoDaParte(tela));
    expect(campoDaParte(tela)?.getAttribute('aria-invalid')).toBe('true');
  });

  it('o aviso da parte some quando a pessoa escolhe a parte', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    botaoDeImportar(tela).click();
    tela.fixture.detectChanges();

    escolherParte(tela, 1);

    expect(textoDaSecao()).not.toContain('Escolha a parte do envio');
    expect(campoDaParte(tela)?.getAttribute('aria-invalid')).toBeNull();
  });

  it('com a parte escolhida, o primeiro aviso do que falta leva o foco ao leiaute', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    escolherParte(tela, 1);

    botaoDeImportar(tela).click();
    tela.fixture.detectChanges();

    expect(textoDaSecao()).not.toContain('Escolha a parte do envio');
    expect(document.activeElement?.id).toBe('notas-leiaute-retorno');
  });

  it('com parte e leiaute escolhidos, o aviso de arquivo leva o foco à escolha do arquivo', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    escolherParte(tela, 1);
    escolherLeiaute(tela);
    botaoDeImportar(tela).click();
    tela.fixture.detectChanges();

    expect(textoDaSecao()).toContain('Escolha o arquivo de retorno do INEP.');
    expect(document.activeElement).toBe(
      secaoDaImportacao(tela).querySelector('.notas__arquivo button'),
    );
    controller.expectNone(ROTA_LOTES);
  });

  it('retorno de um envio já substituído avisa que as partes do envio atual continuam pendentes', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    importarParte(1);

    const substituido = importacao(3, { doUltimoEnvio: false });
    controller.expectOne(ROTA_LOTES).flush(substituido, { status: 201, statusText: 'Created' });
    await responderReleituras([ENVIO_ATUAL]);

    expect(textoDaSecao()).toContain('Retorno de um envio substituído');
    expect(textoDaSecao()).toContain('As partes do envio atual continuam pendentes.');
  });

  it('o retorno do envio atual não traz o aviso de envio substituído', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    importarParte(1);

    controller.expectOne(ROTA_LOTES).flush(importacao(), { status: 201, statusText: 'Created' });
    await responderReleituras([ENVIO_ATUAL]);

    expect(textoDaSecao()).not.toContain('envio substituído');
  });

  it('depois de importar, relê os lotes e os envios e mostra a parte como recebida', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    importarParte(2);

    controller.expectOne(ROTA_LOTES).flush(importacao(), { status: 201, statusText: 'Created' });
    const recebida = envioAoInep({
      ...ENVIO_ATUAL,
      partes: [ENVIO_ATUAL.partes[0], parteDoEnvio(2, { recebidoEm: ['2026-10-28T15:00:00Z'] })],
    });
    await responderReleituras([recebida]);

    const opcoes = Array.from(campoDaParte(tela)?.options ?? [], (opcao) => opcao.text);
    expect(opcoes[2]).toContain('recebido em');
  });

  it('relê também os envios do card de envio quando os dois cards mostram a mesma edição', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio', '2025', [ENVIO_ATUAL]);
    await escolherEdicao(controller, tela, 'retorno', '2025', [], [ENVIO_ATUAL]);
    importarParte(1);

    controller.expectOne(ROTA_LOTES).flush(importacao(), { status: 201, statusText: 'Created' });
    await tick();
    const enviosLidos = controller.match(ROTA_ENVIOS);
    enviosLidos.forEach((pedido) => pedido.flush([ENVIO_ATUAL]));
    controller.expectOne(ROTA_LOTES).flush([]);
    await tick();
    controller.expectOne((r) => r.url.endsWith('/inscricoes-ainda-sem-linha')).flush([]);
    await tela.fixture.whenStable();

    expect(enviosLidos).toHaveLength(2);
  });

  it('só relê os envios do retorno quando o card de envio mostra outra edição', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio', '2024', [ENVIO_ATUAL]);
    await escolherEdicao(controller, tela, 'retorno', '2025', [], [ENVIO_ATUAL]);
    importarParte(1);

    controller.expectOne(ROTA_LOTES).flush(importacao(), { status: 201, statusText: 'Created' });
    await responderReleituras([ENVIO_ATUAL]);

    controller.expectNone(ROTA_ENVIOS.replace('2025', '2024'));
  });

  it('descarta a resposta de um pedido cujo envio já não é o que está em tela', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    importarParte(1);
    const pedido = controller.expectOne(ROTA_LOTES);

    const notas = tela.fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
    const releitura = notas.recarregarEnviosDoRetorno();
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_ATUAL, ENVIO_MAIS_NOVO]);
    await releitura;
    pedido.flush(importacao(), { status: 201, statusText: 'Created' });
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(textoDaSecao()).not.toContain('Resultado da importação');
    // O retorno foi gravado: os históricos da edição em tela são relidos, sem resultado na tela.
    controller.expectOne((r) => r.method === 'GET' && r.url === ROTA_LOTES).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_ATUAL, ENVIO_MAIS_NOVO]);
  });

  it('descarta a resposta de um pedido cuja parte já não é a escolhida em tela', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    importarParte(1);
    const pedido = controller.expectOne(ROTA_LOTES);

    escolherParte(tela, 2);
    const [corpo, opcoes] = recusaNoCampo(422, 'retorno_nao_corresponde_a_parte', 'numeroDaParte');
    pedido.flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(secaoDaImportacao(tela).querySelector('#notas-parte-retorno-recusa')).toBeNull();
    expect(secaoDaImportacao(tela).querySelector('[role="alert"]')).toBeNull();
    expect(campoDaParte(tela)?.value).toBe('2');
    controller.expectNone(ROTA_ENVIOS);
  });

  it('o retorno gravado atualiza os históricos mesmo que a tela já esteja em outra parte', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    importarParte(1);
    const pedido = controller.expectOne(ROTA_LOTES);

    escolherParte(tela, 2);
    pedido.flush(importacao(), { status: 201, statusText: 'Created' });
    await tela.fixture.whenStable();

    controller.expectOne((r) => r.method === 'GET' && r.url === ROTA_LOTES).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_ATUAL]);
    await tela.fixture.whenStable();
    expect(secaoDaImportacao(tela).querySelector('[role="alert"]')).toBeNull();
  });

  it('mostra a recusa de falta de permissão ao importar o retorno da parte', async () => {
    await abrirComEnvios([ENVIO_ATUAL]);
    importarParte(1);
    const [corpo, opcoes] = respostaDeProblema(403, {
      type: 'about:blank',
      title: 'Recusa',
      status: 403,
      code: 'uniplus.auth.forbidden',
    });
    controller.expectOne(ROTA_LOTES).flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    const alerta = secaoDaImportacao(tela).querySelector('[role="alert"]');
    expect(alerta?.textContent).toContain('equipe responsável');
    expect(document.activeElement).toBe(alerta);
    expect(textoDaSecao()).not.toContain('Resultado da importação');
    expect(campoDaParte(tela)?.value).toBe('1');
    expect(campoDaParte(tela)?.selectedOptions[0]?.textContent).not.toContain('recebido em');
    controller.expectNone(ROTA_LOTES);
    controller.expectNone(ROTA_ENVIOS);
  });

  describe('recusas que mandam reler os envios', () => {
    it.each([
      ['retorno_de_envio_superado', 422, 'envioId', 'Há envio mais recente'],
      ['retorno_nao_corresponde_a_parte', 422, 'numeroDaParte', 'Confira se o arquivo é o retorno'],
      ['envio_ao_inep_nao_encontrado', 404, 'envioId', 'Releia o histórico de envios'],
      ['parte_do_envio_nao_encontrada', 404, 'numeroDaParte', 'Releia o histórico de envios'],
    ])(
      '%s: relê os envios, desfaz a escolha e mostra a recusa junto do campo',
      async (...recusa) => {
        const [codigo, status, campo, orientacao] = recusa;
        await abrirComEnvios([ENVIO_ATUAL]);
        importarParte(3);

        const [corpo, opcoes] = recusaNoCampo(status, codigo, campo);
        controller.expectOne(ROTA_LOTES).flush(corpo, opcoes);
        await tela.fixture.whenStable();
        controller.expectOne(ROTA_ENVIOS).flush([ENVIO_MAIS_NOVO]);
        await tela.fixture.whenStable();
        tela.fixture.detectChanges();
        tela.fixture.detectChanges();

        const alerta = secaoDaImportacao(tela).querySelector('[role="alert"]');
        const recusaDoCampo = secaoDaImportacao(tela).querySelector('#notas-parte-retorno-recusa');
        expect(alerta?.textContent).toContain(orientacao);
        expect(recusaDoCampo?.textContent).toContain('Mensagem do campo.');
        expect(recusaDoCampo?.textContent).toContain(`${NS}${codigo}`);
        expect(recusaDoCampo?.querySelector('a')?.getAttribute('href')).toBe(
          `${BASE_DAS_PAGINAS}${NS}${codigo}`,
        );
        expect(campoDaParte(tela)?.value).toBe('');
        expect(campoDaParte(tela)?.getAttribute('aria-describedby')).toContain(
          'notas-parte-retorno-recusa',
        );
      },
    );

    it('a recusa de parte não informada não relê os envios e mantém a escolha', async () => {
      await abrirComEnvios([ENVIO_ATUAL]);
      importarParte(2);

      const [corpo, opcoes] = recusaNoCampo(422, 'parte_do_envio_nao_informada', 'numeroDaParte');
      controller.expectOne(ROTA_LOTES).flush(corpo, opcoes);
      await tela.fixture.whenStable();
      tela.fixture.detectChanges();

      controller.expectNone(ROTA_ENVIOS);
      expect(campoDaParte(tela)?.value).toBe('2');
      expect(textoDaSecao()).toContain('Escolha o envio e a parte.');
    });

    it('a recusa do campo some quando a pessoa escolhe outra parte', async () => {
      await abrirComEnvios([ENVIO_ATUAL]);
      importarParte(2);
      const [corpo, opcoes] = recusaNoCampo(422, 'parte_do_envio_nao_informada', 'numeroDaParte');
      controller.expectOne(ROTA_LOTES).flush(corpo, opcoes);
      await tela.fixture.whenStable();
      tela.fixture.detectChanges();
      expect(secaoDaImportacao(tela).querySelector('#notas-parte-retorno-recusa')).not.toBeNull();

      escolherParte(tela, 3);

      expect(secaoDaImportacao(tela).querySelector('#notas-parte-retorno-recusa')).toBeNull();
    });
  });
});
