import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { NotasDoEnemPage } from './notas-do-enem.page';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import {
  ROTA_EDICAO,
  ROTA_EDICOES,
  ROTA_SNAPSHOT,
  TODAS_AS_CAPACIDADES,
  capacidadesDaTela,
  edicaoDoEnem,
  ROTA_LEIAUTES,
  ROTA_PROCESSO,
  abrirTela,
  escolherEdicao,
  processo,
  providersDaTela,
  snapshotVigente,
  tick,
  type Card,
} from './notas-do-enem.testing';

describe('NotasDoEnemPage', () => {
  let fixture: ComponentFixture<NotasDoEnemPage>;
  let controller: HttpTestingController;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    capacidadesDaTela.set(TODAS_AS_CAPACIDADES);
  });

  afterEach(() => {
    controller
      .match((pedido) => pedido.url.endsWith('/conflitos'))
      .forEach((pedido) => pedido.flush([]));
    controller.verify();
  });

  async function abrir(
    lido: ReturnType<typeof processo>,
    publicada: ReturnType<typeof snapshotVigente> | null = snapshotVigente(),
    resposta: { edicoes?: readonly string[]; falha?: boolean } = {},
  ): Promise<void> {
    ({ fixture, host } = await abrirTela(controller, lido, {}, publicada, resposta));
  }

  const texto = (): string => host.textContent ?? '';
  const seletor = (card: Card = 'envio'): HTMLSelectElement => {
    const select = host.querySelector<HTMLSelectElement>(`#notas-edicao-${card}`);
    if (select === null) throw new Error('O seletor de edição não foi renderizado.');
    return select;
  };

  it('o processo em rascunho explica que falta divulgar e não oferece escolha de edição', async () => {
    await abrir(
      processo({
        status: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      }),
    );

    expect(texto()).toContain('O processo ainda não foi divulgado');
    expect(host.querySelector('sel-seletor-de-edicao')).toBeNull();
  });

  it('o processo sem etapa de nota do ENEM diz que não há onde importar', async () => {
    await abrir(processo(), snapshotVigente({ etapaDoEnem: false }));

    expect(texto()).toContain('Este processo não tem etapa de nota do ENEM');
  });

  it('o processo sem edições declaradas diz que não há o que escolher', async () => {
    await abrir(processo(), snapshotVigente(), { edicoes: [] });

    expect(texto()).toContain('O processo não declara edições do ENEM');
  });

  it('a falha ao ler o snapshot de processo publicado é apresentada', async () => {
    await abrir(processo(), null);

    expect(texto()).toContain('Não foi possível carregar o processo seletivo');
  });

  it('uma configuração que removeu a edição depois da publicação não tira a edição publicada da tela', async () => {
    // A configuração administrativa já não declara a edição 2025; a publicada ainda a declara.
    await abrir(processo(), snapshotVigente(), { edicoes: ['2025'] });

    expect(Array.from(seletor().options).map((o) => o.value)).toEqual(['', '2025']);
  });

  it('mostra as edições recebidas da banca quando a configuração não traz opções', async () => {
    expect('opcoesDosDados' in snapshotVigente().configuracao).toBe(false);
    await abrir(processo(), snapshotVigente(), { edicoes: ['2022', '2023'] });
    expect(Array.from(seletor().options).map((opcao) => opcao.value)).toEqual(['', '2022', '2023']);
    expect(texto()).not.toContain('O processo não declara edições do ENEM');
  });

  it('sem acesso à consulta informa que não há acesso às edições', async () => {
    capacidadesDaTela.set({ ...TODAS_AS_CAPACIDADES, consultarEnviosDoInep: false });
    await abrir(processo());
    expect(texto()).toContain('Sem acesso às edições do ENEM neste processo');
    expect(texto()).not.toContain('O processo não declara edições do ENEM');
    expect(host.querySelector('sel-seletor-de-edicao')).toBeNull();
  });

  it('sem etapa do ENEM a ausência de etapa prevalece sobre a falta de acesso', async () => {
    capacidadesDaTela.set({ ...TODAS_AS_CAPACIDADES, consultarEnviosDoInep: false });
    await abrir(processo(), snapshotVigente({ etapaDoEnem: false }));
    expect(texto()).toContain('Este processo não tem etapa de nota do ENEM');
  });

  it('pede a lista vazia com o tipo de mídia das edições', async () => {
    fixture = TestBed.createComponent(NotasDoEnemPage);
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    controller.expectOne(ROTA_PROCESSO).flush(processo());
    controller
      .match((pedido) => pedido.url === ROTA_LEIAUTES)
      .forEach((pedido) => pedido.flush([]));
    await tick();
    controller.expectOne(ROTA_SNAPSHOT).flush(snapshotVigente());
    await tick();
    const pedido = controller.expectOne(ROTA_EDICOES);
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.edicao-do-enem.v1+json',
    );
    pedido.flush([]);
    await tick();
    controller.expectNone(ROTA_EDICOES);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(texto()).toContain('O processo não declara edições do ENEM');
  });

  it('a falha das edições permite reler o processo, a configuração e as edições', async () => {
    await abrir(processo(), snapshotVigente(), { falha: true });
    expect(texto()).toContain('Não foi possível carregar o processo seletivo');
    Array.from(host.querySelectorAll('button'))
      .find((botao) => botao.textContent?.trim() === 'Tentar novamente')
      ?.click();
    fixture.detectChanges();
    controller.expectOne(ROTA_PROCESSO).flush(processo());
    await tick();
    controller.expectOne(ROTA_SNAPSHOT).flush(snapshotVigente());
    await tick();
    controller.expectOne(ROTA_EDICOES).flush([edicaoDoEnem('2025')]);
    await tick();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(Array.from(seletor().options).map((opcao) => opcao.value)).toEqual(['', '2025']);
  });

  it('cada card tem a própria edição e lê só o histórico dela', async () => {
    await abrir(processo());
    expect(Array.from(seletor().options).map((o) => o.text.trim())).toEqual([
      'Selecione a edição',
      '2024',
      '2025',
    ]);

    seletor('envio').value = '2025';
    seletor('envio').dispatchEvent(new Event('change'));
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(texto()).toContain('Nenhum envio gerado para esta edição');
    expect(texto()).not.toContain('Nenhuma importação de notas nesta edição');
    expect(seletor('retorno').value).toBe('');

    seletor('retorno').value = '2024';
    seletor('retorno').dispatchEvent(new Event('change'));
    controller.expectOne(`${ROTA_EDICAO.replace(/2025$/, '2024')}/lotes-de-notas`).flush([]);
    controller.expectOne(`${ROTA_EDICAO.replace(/2025$/, '2024')}/envios-ao-inep`).flush([]);
    fixture.detectChanges();
    await tick();
    controller
      .expectOne(
        (r) => r.url === `${ROTA_EDICAO.replace(/2025$/, '2024')}/inscricoes-ainda-sem-linha`,
      )
      .flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(texto()).toContain('Nenhuma importação de notas nesta edição');
    expect(seletor('envio').value).toBe('2025');
  });

  it('o histórico de envios que falha oferece tentar de novo e relê só os envios', async () => {
    await abrir(processo());
    seletor('envio').value = '2025';
    seletor('envio').dispatchEvent(new Event('change'));
    controller
      .expectOne(`${ROTA_EDICAO}/envios-ao-inep`)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(texto()).toContain('Não foi possível carregar os envios');

    const tentar = Array.from(host.querySelectorAll('button')).find(
      (botao) => botao.textContent?.trim() === 'Tentar novamente',
    );
    tentar?.click();
    fixture.detectChanges();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([]);
    await tick();
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.detectChanges();

    expect(texto()).toContain('Nenhum envio gerado para esta edição');
    expect(texto()).not.toContain('Não foi possível carregar os envios');
  });

  it('a leitura do processo que termina depois de uma mais nova não a sobrescreve', async () => {
    fixture = TestBed.createComponent(NotasDoEnemPage);
    fixture.detectChanges();
    controller
      .expectOne(ROTA_PROCESSO)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    controller
      .expectOne((r) => r.url === ROTA_LEIAUTES && r.params.get('tipo') === 'ENVIO')
      .flush([]);
    controller
      .expectOne((r) => r.url === ROTA_LEIAUTES && r.params.get('tipo') === 'RETORNO')
      .flush([]);
    await fixture.whenStable();

    const notas = fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
    const antiga = notas.recarregarProcesso();
    const [pedidoAntigo] = controller.match(ROTA_PROCESSO);
    const recente = notas.recarregarProcesso();
    const pedidoRecente = controller.expectOne(ROTA_PROCESSO);

    pedidoRecente.flush(
      processo({
        status: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      }),
    );
    await recente;
    pedidoAntigo.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await antiga;

    expect(notas.processo().estado).toBe('lido');
  });

  describe('nova tentativa da leitura do processo, que espera a resposta com await', () => {
    const botaoDeTentar = (): HTMLButtonElement =>
      Array.from(host.querySelectorAll('button')).find(
        (botao) => botao.textContent?.trim() === 'Tentar novamente',
      ) as HTMLButtonElement;
    const situacao = (): string =>
      host.querySelector('ui-situacao-da-nova-tentativa')?.textContent ?? '';

    async function abrirComProcessoRecusado(): Promise<void> {
      fixture = TestBed.createComponent(NotasDoEnemPage);
      host = fixture.nativeElement as HTMLElement;
      fixture.detectChanges();
      controller
        .expectOne(ROTA_PROCESSO)
        .flush(null, { status: 503, statusText: 'Service Unavailable' });
      controller
        .expectOne((r) => r.url === ROTA_LEIAUTES && r.params.get('tipo') === 'ENVIO')
        .flush([]);
      controller
        .expectOne((r) => r.url === ROTA_LEIAUTES && r.params.get('tipo') === 'RETORNO')
        .flush([]);
      await fixture.whenStable();
      fixture.detectChanges();
    }

    it('a tentativa em curso mantém o aviso, mostra a espera e some quando o processo chega', async () => {
      await abrirComProcessoRecusado();
      expect(texto()).toContain('Não foi possível carregar o processo seletivo');

      botaoDeTentar().click();
      fixture.detectChanges();

      expect(situacao()).toBe('Tentando novamente…');
      expect(texto()).toContain('Carregando o processo seletivo…');
      expect(texto()).toContain('Não foi possível carregar o processo seletivo');
      expect(host.querySelectorAll('[role="status"]')).toHaveLength(1);
      controller.expectOne(ROTA_PROCESSO).flush(
        processo({
          status: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
        }),
      );
      await tick();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(texto()).not.toContain('Não foi possível carregar o processo seletivo');
      expect(texto()).toContain('O processo ainda não foi divulgado');
    });

    it('a recusa de novo passa a "também falhou" e mantém o botão', async () => {
      await abrirComProcessoRecusado();

      botaoDeTentar().click();
      fixture.detectChanges();
      controller
        .expectOne(ROTA_PROCESSO)
        .flush(null, { status: 503, statusText: 'Service Unavailable' });
      await tick();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(situacao()).toBe('A nova tentativa também falhou.');
      expect(botaoDeTentar()).toBeTruthy();
    });
  });

  it('a releitura do histórico invalida a leitura anterior que ainda não voltou', async () => {
    await abrir(processo());
    const notas = fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
    const rota = `${ROTA_EDICAO}/envios-ao-inep`;

    const escolha = notas.escolherEdicaoDeEnvio('2025');
    const pedidoAntigo = controller.expectOne(rota);
    const recarga = notas.recarregarEnvios();
    const pedidoRecente = controller.expectOne(rota);

    pedidoRecente.flush([{ id: 'gerado-agora' }]);
    await recarga;
    pedidoAntigo.flush([]);
    await escolha;

    const envios = notas.envios();
    expect(envios.estado === 'lido' ? envios.dados : null).toEqual([{ id: 'gerado-agora' }]);
  });

  it('volta a "sem edição" ao desfazer a escolha, sem ler nada', async () => {
    await abrir(processo());
    await escolherEdicao(controller, { fixture, host }, 'envio');
    expect(texto()).toContain('Nenhum envio gerado para esta edição');

    seletor('envio').value = '';
    seletor('envio').dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(texto()).toContain('Escolha a edição do ENEM para gerar o envio');
    expect(texto()).not.toContain('Nenhum envio gerado para esta edição');
  });
});
