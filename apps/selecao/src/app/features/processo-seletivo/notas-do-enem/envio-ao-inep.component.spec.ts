import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MudancasNaImportacao } from './fim-da-importacao/mudancas-na-importacao';
import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  ROTA_EDICAO,
  abrirTela,
  escolherEdicao,
  leiaute as leiauteDoCatalogo,
  providersDaTela,
  tick,
  trocarEdicao,
  type TelaAberta,
} from './notas-do-enem.testing';

const ENVIO_DE_DUAS_PARTES = envioAoInep({
  partes: [parteDoEnvio(1), parteDoEnvio(2, { totalDeCpfs: 1 })],
});

const DOIS_LEIAUTES = [
  leiauteDoCatalogo('ENVIO_CPF', 'ENVIO'),
  leiauteDoCatalogo('ENVIO_CPF_COM_NOME', 'ENVIO'),
];

describe('EnvioAoInepComponent', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  const secao = (): HTMLElement => {
    const el = tela.host.querySelector<HTMLElement>('sel-envio-ao-inep');
    if (el === null) throw new Error('A seção de envio não foi renderizada.');
    return el;
  };
  const botao = (): HTMLButtonElement => {
    const el = Array.from(secao().querySelectorAll('button')).find((b) =>
      /envio/.test(b.textContent ?? ''),
    );
    if (el === undefined) throw new Error('O botão de envio não foi renderizado.');
    return el;
  };
  const leiaute = (): HTMLSelectElement => {
    const el = secao().querySelector<HTMLSelectElement>('#notas-leiaute-envio');
    if (el === null) throw new Error('O seletor de leiaute não foi renderizado.');
    return el;
  };
  const escolherLeiaute = (valor: string): void => {
    const select = leiaute();
    select.value = valor;
    select.dispatchEvent(new Event('change'));
  };

  it('com um único leiaute, não há campo para escolher e as orientações o apresentam como texto', async () => {
    tela = await abrirTela(controller);

    expect(secao().querySelector('select#notas-leiaute-envio')).toBeNull();
    const orientacoes = secao().querySelector('sel-orientacoes-do-enem')?.textContent ?? '';
    expect(orientacoes).toContain('Leiaute de envio');
    expect(orientacoes).toContain('ENVIO_CPF v1');
    expect(orientacoes).toContain('Leiaute ENVIO_CPF');
    expect(orientacoes).not.toContain('vv1');
  });

  it('com dois ou mais leiautes, monta as opções do catálogo sem escolher nenhuma', async () => {
    tela = await abrirTela(controller, undefined, { envio: DOIS_LEIAUTES });

    expect(Array.from(leiaute().options).map((o) => o.text.trim())).toEqual([
      'Selecione o leiaute',
      'Leiaute ENVIO_CPF (v1)',
      'Leiaute ENVIO_CPF_COM_NOME (v1)',
    ]);
    expect(leiaute().value).toBe('');
  });

  it('sem edição, o botão fica desabilitado e descrito pelo motivo, e nada é enviado', async () => {
    tela = await abrirTela(controller);

    expect([botao().disabled, botao().getAttribute('aria-disabled')]).toEqual([false, 'true']);
    const motivo = secao().querySelector<HTMLElement>(
      `#${botao().getAttribute('aria-describedby')}`,
    );
    expect(motivo?.textContent).toBe('Escolha a edição do ENEM para gerar o envio.');
    botao().click();
    controller.expectNone((r) => r.method === 'POST');
  });

  it('com a edição escolhida e sem leiaute, não envia e leva o foco ao leiaute', async () => {
    tela = await abrirTela(controller, undefined, { envio: DOIS_LEIAUTES });
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    tela.fixture.detectChanges();

    controller.expectNone((r) => r.method === 'POST');
    expect(secao().textContent).toContain('Escolha o leiaute do arquivo de envio.');
    expect(document.activeElement).toBe(leiaute());
  });

  it('gera uma vez só apesar do duplo clique e informa o total de CPFs e de partes', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    botao().click();
    tela.fixture.detectChanges();
    expect(botao().getAttribute('aria-busy')).toBe('true');

    const req = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
    expect(req.request.body).toEqual({ leiauteCodigo: 'ENVIO_CPF', leiauteVersao: 'v1' });
    expect(req.request.headers.get('Idempotency-Key')).toMatch(/^[\x20-\x7e]{1,255}$/);
    req.flush(ENVIO_DE_DUAS_PARTES, { status: 201, statusText: 'Created' });
    await tick();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([ENVIO_DE_DUAS_PARTES]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(tela.host.textContent).toContain(
      'Envio gerado: 1.001 CPFs em 2 partes. Baixe cada parte abaixo.',
    );
    expect(botao().getAttribute('aria-busy')).toBeNull();
    expect(TestBed.inject(MudancasNaImportacao).revisao()).toBe(1);
  });

  it('com uma parte e um CPF, o aviso fica no singular', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    const envio = envioAoInep({ partes: [parteDoEnvio(1, { totalDeCpfs: 1 })] });
    controller
      .expectOne(`${ROTA_EDICAO}/envios-ao-inep`)
      .flush(envio, { status: 201, statusText: 'Created' });
    await tick();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([envio]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(secao().querySelector('.notas__sucesso')?.textContent).toContain(
      'Envio gerado: 1 CPF em 1 parte.',
    );
  });

  it('depois de uma falha incerta, a nova tentativa repete a mesma chave de idempotência', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    const primeira = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
    const chave = primeira.request.headers.get('Idempotency-Key');
    primeira.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller
      .expectOne((r) => r.method === 'GET' && r.url === `${ROTA_EDICAO}/envios-ao-inep`)
      .flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    botao().click();
    const segunda = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);

    expect(chave).not.toBeNull();
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(chave);
    segunda.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller.expectOne((r) => r.method === 'GET').flush([]);
  });

  it('depois de uma recusa 4xx, a nova tentativa leva outra chave', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    const primeira = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
    const chave = primeira.request.headers.get('Idempotency-Key');
    const [corpo, opcoes] = recusaSemInscritos();
    primeira.flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    botao().click();
    const segunda = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);

    expect(segunda.request.headers.get('Idempotency-Key')).not.toBe(chave);
    segunda.flush(corpo, opcoes);
  });

  it('trocar a edição ou o leiaute depois de uma falha incerta também troca a chave', async () => {
    tela = await abrirTela(controller, undefined, { envio: DOIS_LEIAUTES });
    await escolherEdicao(controller, tela, 'envio');
    escolherLeiaute('ENVIO_CPF|v1');
    botao().click();
    const primeira = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
    const chave = primeira.request.headers.get('Idempotency-Key');
    primeira.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller.expectOne((r) => r.method === 'GET').flush([]);
    await tela.fixture.whenStable();

    escolherLeiaute('ENVIO_CPF_COM_NOME|v1');
    tela.fixture.detectChanges();
    botao().click();
    const segunda = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);

    expect(segunda.request.headers.get('Idempotency-Key')).not.toBe(chave);
    segunda.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller.expectOne((r) => r.method === 'GET').flush([]);
  });

  it('voltar ao leiaute de uma falha incerta depois de gerar outro leiaute repete a chave do primeiro', async () => {
    tela = await abrirTela(controller, undefined, { envio: DOIS_LEIAUTES });
    await escolherEdicao(controller, tela, 'envio');
    const gerarComFalhaIncerta = async (codigo: string): Promise<string | null> => {
      escolherLeiaute(`${codigo}|v1`);
      tela.fixture.detectChanges();
      botao().click();
      const pedido = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
      const chave = pedido.request.headers.get('Idempotency-Key');
      pedido.flush(null, { status: 503, statusText: 'Service Unavailable' });
      await tick();
      controller.expectOne((r) => r.method === 'GET').flush([]);
      await tela.fixture.whenStable();
      return chave;
    };

    const chaveDoPrimeiro = await gerarComFalhaIncerta('ENVIO_CPF');
    const chaveDoOutro = await gerarComFalhaIncerta('ENVIO_CPF_COM_NOME');
    const chaveDaVolta = await gerarComFalhaIncerta('ENVIO_CPF');

    expect(chaveDoPrimeiro).not.toBeNull();
    expect(chaveDoOutro).not.toBe(chaveDoPrimeiro);
    expect(chaveDaVolta).toBe(chaveDoPrimeiro);
  });

  it('falha de servidor manda conferir o histórico e o relê, porque a geração pode ter sido registrada', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    controller
      .expectOne((r) => r.method === 'POST' && r.url === `${ROTA_EDICAO}/envios-ao-inep`)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller
      .expectOne((r) => r.method === 'GET' && r.url === `${ROTA_EDICAO}/envios-ao-inep`)
      .flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(secao().querySelector('[role="alert"]')?.textContent).toContain(
      'Confira-o antes de gerar outro arquivo',
    );
  });

  it('a recusa da geração do envio mostra o bloco do suporte fora do alerta', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    const [corpo, opcoes] = recusaSemInscritos();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    const bloco = secao().querySelector('ui-referencia-ao-suporte');
    expect(bloco?.textContent).toContain('0af7651916cd43dd8448eb211c80319c');
    expect(secao().querySelector('[role="alert"] ui-referencia-ao-suporte')).toBeNull();
  });

  it('edição sem inscritos chega como aviso orientador e foca o alerta', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');

    botao().click();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush(
      JSON.stringify({
        type: 'about:blank',
        title: 'Edição sem inscritos',
        status: 422,
        code: 'uniplus.selecao.notas_do_enem.edicao_sem_inscritos',
        traceId: '0af7651916cd43dd8448eb211c80319c',
      }),
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    await tick();

    const alerta = secao().querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.classList.contains('alert--warning')).toBe(true);
    expect(alerta?.textContent).toContain(
      'Gere o arquivo depois que os candidatos enviarem as inscrições.',
    );
    expect(document.activeElement).toBe(alerta);
    expect(secao().querySelector('sel-partes-do-envio')).toBeNull();
    expect(secao().textContent).not.toContain('Baixar parte');
  });

  const recusaSemInscritos = (): [string, object] => [
    JSON.stringify({
      type: 'about:blank',
      title: 'Edição sem inscritos',
      status: 422,
      code: 'uniplus.selecao.notas_do_enem.edicao_sem_inscritos',
      traceId: '0af7651916cd43dd8448eb211c80319c',
    }),
    {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  ];

  it('a recusa de uma edição some ao trocar de edição', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');
    botao().click();
    const [corpo, opcoes] = recusaSemInscritos();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(secao().querySelector('[role="alert"]')).not.toBeNull();

    await trocarEdicao(controller, tela, 'envio', '2024');
    await tick();
    tela.fixture.detectChanges();

    expect(secao().querySelector('[role="alert"]')).toBeNull();
  });

  it('a resposta que chega depois da troca de edição não é aplicada à nova', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'envio');
    botao().click();
    const pedido = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);

    await trocarEdicao(controller, tela, 'envio', '2024');
    const [corpo, opcoes] = recusaSemInscritos();
    pedido.flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(secao().querySelector('[role="alert"]')).toBeNull();
  });

  it('o erro do leiaute some ao escolher um leiaute válido', async () => {
    tela = await abrirTela(controller, undefined, { envio: DOIS_LEIAUTES });
    await escolherEdicao(controller, tela, 'envio');
    botao().click();
    tela.fixture.detectChanges();
    expect(leiaute().getAttribute('aria-invalid')).toBe('true');

    escolherLeiaute('ENVIO_CPF|v1');
    tela.fixture.detectChanges();

    expect(leiaute().getAttribute('aria-invalid')).toBeNull();
    expect(secao().textContent).not.toContain('Escolha o leiaute do arquivo de envio.');
  });

  it('o histórico mostra quem gerou o envio e, sem o nome, diz que não foi registrado', async () => {
    tela = await abrirTela(controller);
    const envio = envioAoInep({
      id: '01960000-0000-7000-0000-0000000005ee',
      geradoEm: '2026-10-26T12:00:00Z',
    });
    await escolherEdicao(controller, tela, 'envio', '2025', [
      { ...envio, geradoPorNome: 'Diogo Bruno Filipe Souza' },
      {
        ...envio,
        id: '01960000-0000-7000-0000-0000000005ef',
        geradoPorNome: null,
        geradoEm: '2026-10-25T12:00:00Z',
      },
    ]);

    const linhas = Array.from(secao().querySelectorAll('tbody tr')).map((tr) =>
      (tr.textContent ?? '').replace(/\s+/g, ' '),
    );
    expect(linhas[0]).toContain('Diogo Bruno Filipe Souza');
    expect(linhas[1]).toContain('Não registrado');
  });
});
