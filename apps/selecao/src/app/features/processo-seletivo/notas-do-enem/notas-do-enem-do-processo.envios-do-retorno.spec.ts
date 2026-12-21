import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envioAoInep } from './envios-ao-inep.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import {
  PROCESSO_ID,
  ROTA_EDICAO,
  abrirTela,
  processo,
  providersDaTela,
  responderALeituraInicial,
  capacidadesDaTela,
  TODAS_AS_CAPACIDADES,
} from './notas-do-enem.testing';

const ROTA_ENVIOS = `${ROTA_EDICAO}/envios-ao-inep`;
const ROTA_LOTES = `${ROTA_EDICAO}/lotes-de-notas`;

const ENVIO_ANTIGO = envioAoInep({
  id: '01960000-0000-7000-0000-000000000610',
  geradoEm: '2026-10-01T12:00:00Z',
});
const ENVIO_ATUAL = envioAoInep({
  id: '01960000-0000-7000-0000-000000000611',
  geradoEm: '2026-10-26T12:00:00Z',
});

describe('NotasDoEnemDoProcesso: envios da edição da importação', () => {
  let fixture: ComponentFixture<NotasDoEnemPage>;
  let controller: HttpTestingController;
  let notas: NotasDoEnemDoProcesso;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    ({ fixture } = await abrirTela(controller, processo()));
    notas = fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
  });

  afterEach(() => {
    controller.verify();
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
  });

  it.each([false, true])(
    'consulta os envios do retorno conforme a capacidade %s',
    async (permitido) => {
      capacidadesDaTela.set({ ...TODAS_AS_CAPACIDADES, consultarEnviosDoInep: permitido });
      const escolha = notas.escolherEdicaoDeRetorno('2025');
      controller.expectOne(ROTA_LOTES).flush([]);
      controller.match(`${ROTA_EDICAO}/conflitos`).forEach((pedido) => pedido.flush([]));
      if (permitido) controller.expectOne(ROTA_ENVIOS).flush([]);
      else controller.expectNone(ROTA_ENVIOS);
      await escolha;
      expect(notas.enviosDoRetorno().estado).toBe(permitido ? 'lido' : 'lendo');
    },
  );

  async function escolherEdicaoDeRetorno(envios: readonly object[]): Promise<void> {
    const escolha = notas.escolherEdicaoDeRetorno('2025');
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.match(`${ROTA_EDICAO}/conflitos`).forEach((pedido) => pedido.flush([]));
    controller.expectOne(ROTA_ENVIOS).flush(envios);
    await escolha;
  }

  it('ao escolher a edição da importação, lê os lotes e os envios dela', async () => {
    await escolherEdicaoDeRetorno([ENVIO_ANTIGO, ENVIO_ATUAL]);

    expect(notas.lotes().estado).toBe('lido');
    expect(notas.enviosDoRetorno().estado).toBe('lido');
    expect(notas.envios().estado).toBe('lendo');
  });

  it('lê conflitos ao escolher a edição e depois da importação', async () => {
    await escolherEdicaoDeRetorno([]);
    expect(notas.conflitosDaEdicao.leitura()).toEqual({ estado: 'lido', dados: [] });
    const leitura = notas.aposImportarRetorno();
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush([]);
    controller.expectOne(`${ROTA_EDICAO}/conflitos`).flush([]);
    await leitura;
    expect(notas.conflitosDaEdicao.leitura().estado).toBe('lido');
  });

  it('preserva conflitos na falha da releitura e limpa ao recuperar ou trocar de edição', async () => {
    const escolha = notas.escolherEdicaoDeRetorno('2025');
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush([]);
    controller.expectOne(`${ROTA_EDICAO}/conflitos`).flush(null, { status: 503, statusText: 'x' });
    await escolha;
    expect(notas.conflitosDaEdicao.leitura().estado).toBe('falha');
    const primeira = notas.conflitosDaEdicao.ler();
    controller.expectOne(`${ROTA_EDICAO}/conflitos`).flush([]);
    await primeira;
    const anterior = notas.conflitosDaEdicao.leitura();
    if (anterior.estado !== 'lido') throw new Error('Leitura ausente');
    const falha = notas.conflitosDaEdicao.ler();
    controller.expectOne(`${ROTA_EDICAO}/conflitos`).flush(null, { status: 503, statusText: 'x' });
    await falha;
    expect(notas.conflitosDaEdicao.leitura()).toMatchObject({
      estado: 'lido',
      dados: anterior.dados,
      falhaDaReleitura: expect.any(String),
    });
    const preservada = notas.conflitosDaEdicao.leitura();
    if (preservada.estado !== 'lido') throw new Error('Leitura ausente');
    expect(preservada.dados).toBe(anterior.dados);
    const recuperacao = notas.conflitosDaEdicao.ler();
    controller.expectOne(`${ROTA_EDICAO}/conflitos`).flush([]);
    await recuperacao;
    expect(notas.conflitosDaEdicao.leitura()).toEqual({ estado: 'lido', dados: [] });
    await notas.escolherEdicaoDeRetorno('');
    expect(notas.conflitosDaEdicao.leitura().estado).toBe('lendo');
  });

  it('não consulta conflitos sem capacidade', async () => {
    capacidadesDaTela.set({ ...TODAS_AS_CAPACIDADES, consultarRetornoDoInep: false });
    const escolha = notas.escolherEdicaoDeRetorno('2025');
    controller.expectOne(ROTA_ENVIOS).flush([]);
    controller.expectNone(`${ROTA_EDICAO}/conflitos`);
    await escolha;
    expect(notas.conflitosDaEdicao.leitura().estado).toBe('lendo');
  });

  it('descarta conflitos da edição anterior', async () => {
    const antiga = notas.escolherEdicaoDeRetorno('2025');
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush([]);
    const pedido = controller.expectOne(`${ROTA_EDICAO}/conflitos`);
    await notas.escolherEdicaoDeRetorno('');
    pedido.flush([]);
    await antiga;
    expect(notas.conflitosDaEdicao.leitura().estado).toBe('lendo');
  });

  it('o envio atual da importação é o gerado por último, qualquer que seja a ordem', async () => {
    await escolherEdicaoDeRetorno([ENVIO_ATUAL, ENVIO_ANTIGO]);

    expect(notas.envioAtualDoRetorno()).toEqual(ENVIO_ATUAL);
  });

  it('sem envio gerado, não há envio atual', async () => {
    await escolherEdicaoDeRetorno([]);

    expect(notas.envioAtualDoRetorno()).toBeNull();
  });

  it('a falha ao ler os envios deixa a edição sem envio atual', async () => {
    const escolha = notas.escolherEdicaoDeRetorno('2025');
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.match(`${ROTA_EDICAO}/conflitos`).forEach((pedido) => pedido.flush([]));
    controller.expectOne(ROTA_ENVIOS).flush(null, { status: 503, statusText: 'x' });
    await escolha;

    expect(notas.enviosDoRetorno().estado).toBe('falha');
    expect(notas.envioAtualDoRetorno()).toBeNull();
  });

  it('a recarga dos envios da importação marca a leitura em curso sem mexer nos envios do card de envio', async () => {
    await escolherEdicaoDeRetorno([ENVIO_ATUAL]);

    const recarga = notas.recarregarEnviosDoRetorno();
    expect(notas.relendoEnviosDoRetorno()).toBe(true);
    expect(notas.relendoEnvios()).toBe(false);
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_ATUAL]);
    await recarga;

    expect(notas.relendoEnviosDoRetorno()).toBe(false);
  });

  it('abrir outro processo esquece a edição e os envios da importação', async () => {
    await escolherEdicaoDeRetorno([ENVIO_ATUAL]);

    const abertura = notas.abrir(PROCESSO_ID);
    await responderALeituraInicial(controller, processo());
    await abertura;

    expect(notas.edicaoDeRetorno()).toBe('');
    expect(notas.enviosDoRetorno().estado).toBe('lendo');
    expect(notas.envioAtualDoRetorno()).toBeNull();
  });

  it('depois de importar, relê os lotes e os envios da importação', async () => {
    await escolherEdicaoDeRetorno([ENVIO_ATUAL]);

    const leitura = notas.aposImportarRetorno();
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.match(`${ROTA_EDICAO}/conflitos`).forEach((pedido) => pedido.flush([]));
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_ATUAL]);
    await leitura;

    expect(notas.envios().estado).toBe('lendo');
  });

  it('com a mesma edição nos dois cards, relê também os envios do card de envio', async () => {
    const escolhaDeEnvio = notas.escolherEdicaoDeEnvio('2025');
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_ATUAL]);
    await escolhaDeEnvio;
    await escolherEdicaoDeRetorno([ENVIO_ATUAL]);

    const leitura = notas.aposImportarRetorno();
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.match(`${ROTA_EDICAO}/conflitos`).forEach((pedido) => pedido.flush([]));
    const pedidosDeEnvios = controller.match(ROTA_ENVIOS);
    pedidosDeEnvios.forEach((pedido) => pedido.flush([ENVIO_ATUAL]));
    await leitura;

    expect(pedidosDeEnvios).toHaveLength(2);
  });

  it('depois de gerar um envio, relê também os envios da importação quando a edição é a mesma', async () => {
    await escolherEdicaoDeRetorno([]);
    const escolhaDoEnvio = notas.escolherEdicaoDeEnvio('2025');
    controller.expectOne(ROTA_ENVIOS).flush([]);
    await escolhaDoEnvio;

    const leitura = notas.aposGerarEnvio();
    const pedidos = controller.match(ROTA_ENVIOS);
    expect(pedidos).toHaveLength(2);
    pedidos.forEach((pedido) => pedido.flush([ENVIO_ATUAL]));
    await leitura;

    expect(notas.envioAtualDoRetorno()).toEqual(ENVIO_ATUAL);
  });

  it('depois de gerar um envio, não relê os envios da importação de outra edição', async () => {
    await escolherEdicaoDeRetorno([]);
    const escolhaDoEnvio = notas.escolherEdicaoDeEnvio('2024');
    controller.expectOne(`${ROTA_EDICAO.replace('2025', '2024')}/envios-ao-inep`).flush([]);
    await escolhaDoEnvio;

    const leitura = notas.aposGerarEnvio();
    controller
      .expectOne(`${ROTA_EDICAO.replace('2025', '2024')}/envios-ao-inep`)
      .flush([ENVIO_ATUAL]);
    await leitura;

    controller.expectNone(ROTA_ENVIOS);
  });
});
