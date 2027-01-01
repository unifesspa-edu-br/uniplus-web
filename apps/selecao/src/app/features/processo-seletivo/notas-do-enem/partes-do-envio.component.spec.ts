import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  ROTA_EDICAO,
  abrirTela,
  escolherEdicao,
  processo,
  providersDaTela,
  tick,
  trocarEdicao,
  type TelaAberta,
} from './notas-do-enem.testing';

/** Os CPFs de duas personas do portal (fernanda.drumond e kevin.carvalho), sem pontuação. */
const ARQUIVO_DA_PARTE = '69959836371\n33257350376\n';
const PADRAO_DE_CPF = /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/;

const ENVIO = envioAoInep({
  id: '01960000-0000-7000-0000-000000000620',
  partes: [parteDoEnvio(1), parteDoEnvio(2, { totalDeCpfs: 1 })],
});
const ROTA_DA_PARTE_2 = `${ROTA_EDICAO}/envios-ao-inep/${ENVIO.id}/partes/2/arquivo`;

/** O texto de cada célula da linha, separado por espaço, sem a quebra do modelo. */
function textoDaLinha(linha: Element): string {
  const celulas = Array.from(linha.querySelectorAll('td'));
  return celulas.map((celula) => (celula.textContent ?? '').replace(/\s+/g, ' ').trim()).join(' ');
}

function textoDe(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsText(blob);
  });
}

function recusaDaAPI(codigo: string, status: number): [string, object] {
  return [
    JSON.stringify({
      type: 'about:blank',
      title: 'Recusa',
      status,
      code: `uniplus.selecao.notas_do_enem.${codigo}`,
      traceId: '0af7651916cd43dd8448eb211c80319c',
    }),
    {
      status,
      statusText: 'Recusa',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  ];
}

/** Troca a função de `URL` só neste teste; a que não existia volta a não existir. */
function trocarNaURL(nome: 'createObjectURL' | 'revokeObjectURL', substituta: unknown): void {
  const original = Object.getOwnPropertyDescriptor(URL, nome);
  Object.defineProperty(URL, nome, { configurable: true, writable: true, value: substituta });
  onTestFinished(() => {
    if (original) Object.defineProperty(URL, nome, original);
    else Reflect.deleteProperty(URL, nome);
  });
}

describe('PartesDoEnvioComponent', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;
  let blobsSalvos: Blob[];
  let nomesSalvos: string[];

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    blobsSalvos = [];
    nomesSalvos = [];
    const criarEndereco = vi.fn((blob: Blob) => {
      blobsSalvos.push(blob);
      return 'blob:parte';
    });
    trocarNaURL('createObjectURL', criarEndereco);
    trocarNaURL('revokeObjectURL', vi.fn());
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      nomesSalvos.push(this.download);
    });
  });

  afterEach(() => {
    controller.verify();
    vi.restoreAllMocks();
  });

  const partes = (): HTMLElement => {
    const el = tela.host.querySelector<HTMLElement>('sel-partes-do-envio');
    if (el === null) throw new Error('As partes do envio não foram renderizadas.');
    return el;
  };
  const botoes = (): HTMLButtonElement[] =>
    Array.from(partes().querySelectorAll<HTMLButtonElement>('button'));
  const linhas = (): string[] =>
    Array.from(partes().querySelectorAll('tbody tr')).map(textoDaLinha);
  const abrirComOEnvio = async (identificador: string | null = null): Promise<void> => {
    tela = await abrirTela(controller, processo({ identificadorLegivel: identificador }));
    await escolherEdicao(controller, tela, 'envio', '2025', [ENVIO]);
  };

  it('lista cada parte com a contagem de CPFs, o retorno e o botão para baixá-la', async () => {
    await abrirComOEnvio();

    expect(linhas()).toEqual([
      '1 de 2 1.000 Pendente Baixar parte 1',
      '2 de 2 1 Pendente Baixar parte 2',
    ]);
    expect(botoes().map((b) => b.textContent?.trim())).toEqual([
      'Baixar parte 1',
      'Baixar parte 2',
    ]);
  });

  it('mostra quando o retorno da parte foi recebido', async () => {
    tela = await abrirTela(controller);
    const recebida = envioAoInep({
      id: ENVIO.id,
      partes: [parteDoEnvio(1, { recebidoEm: ['2026-10-27T12:00:00Z'] }), parteDoEnvio(2)],
    });
    await escolherEdicao(controller, tela, 'envio', '2025', [recebida]);

    expect(linhas()[0]).toContain('Recebido em 27/10/2026');
    expect(linhas()[1]).toContain('Pendente');
  });

  it('baixa a parte pelo nome do processo, da edição e da parte, sem deixar CPF na tela', async () => {
    await abrirComOEnvio('medicina-2027');

    botoes()[1].click();
    controller.expectOne(ROTA_DA_PARTE_2).flush(ARQUIVO_DA_PARTE, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(nomesSalvos).toEqual(['medicina-2027-envio-2025-parte-2-de-2.txt']);
    expect(await textoDe(blobsSalvos[0])).toBe(ARQUIVO_DA_PARTE);
    expect(tela.host.textContent).not.toMatch(PADRAO_DE_CPF);
  });

  it('sem identificador do processo, usa o nome genérico no arquivo', async () => {
    await abrirComOEnvio();

    botoes()[0].click();
    controller
      .expectOne(`${ROTA_EDICAO}/envios-ao-inep/${ENVIO.id}/partes/1/arquivo`)
      .flush(ARQUIVO_DA_PARTE, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    await tick();

    expect(nomesSalvos).toEqual(['notas-do-enem-envio-2025-parte-1-de-2.txt']);
  });

  it('baixa uma parte por vez: durante o download, todos os botões ficam parados e o da parte diz que baixa', async () => {
    await abrirComOEnvio();

    botoes()[1].click();
    botoes()[0].click();
    tela.fixture.detectChanges();

    expect(botoes().every((b) => b.getAttribute('aria-disabled') === 'true')).toBe(true);
    expect(botoes()[1].textContent?.trim()).toBe('Baixando…');
    expect(botoes()[1].getAttribute('aria-busy')).toBe('true');
    controller.expectOne(ROTA_DA_PARTE_2).flush(ARQUIVO_DA_PARTE);
    await tick();
    tela.fixture.detectChanges();

    expect(botoes().every((b) => !b.hasAttribute('aria-disabled'))).toBe(true);
    expect(botoes()[1].textContent?.trim()).toBe('Baixar parte 2');
  });

  it('parte que a API não encontra é recusada, não é salva e manda reler os envios', async () => {
    await abrirComOEnvio();

    botoes()[1].click();
    const [corpo, opcoes] = recusaDaAPI('parte_do_envio_nao_encontrada', 404);
    controller.expectOne(ROTA_DA_PARTE_2).flush(corpo, opcoes);
    await tick();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([structuredClone(ENVIO)]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    const alerta = partes().querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.textContent).toContain('Não foi possível baixar a parte.');
    expect(alerta?.textContent).toContain('Releia o histórico de envios.');
    expect(document.activeElement).toBe(alerta);
    expect(nomesSalvos).toEqual([]);
  });

  it('falha de servidor diz que baixar não altera nada e não relê os envios', async () => {
    await abrirComOEnvio();

    botoes()[1].click();
    controller.expectOne(ROTA_DA_PARTE_2).flush(null, { status: 503, statusText: 'Indisponível' });
    await tick();
    tela.fixture.detectChanges();

    expect(partes().querySelector('[role="alert"]')?.textContent).toContain(
      'Baixar não altera nada: tente de novo.',
    );
    expect(botoes().every((b) => !b.disabled && !b.hasAttribute('aria-disabled'))).toBe(true);
  });

  it('a recusa de uma edição some ao trocar de edição', async () => {
    await abrirComOEnvio();
    botoes()[1].click();
    const [corpo, opcoes] = recusaDaAPI('parte_do_envio_nao_encontrada', 404);
    controller.expectOne(ROTA_DA_PARTE_2).flush(corpo, opcoes);
    await tick();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([ENVIO]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    await trocarEdicao(controller, tela, 'envio', '2024');
    tela.fixture.detectChanges();

    expect(tela.host.querySelector('sel-partes-do-envio [role="alert"]')).toBeNull();
  });

  it('a recusa que chega depois de outro envio ocupar a tela não é mostrada nele', async () => {
    await abrirComOEnvio();
    botoes()[1].click();
    const pedido = controller.expectOne(ROTA_DA_PARTE_2);

    const maisNovo = envioAoInep({
      id: '01960000-0000-7000-0000-000000000621',
      geradoEm: '2026-11-02T12:00:00Z',
      partes: [parteDoEnvio(1), parteDoEnvio(2)],
    });
    const notas = tela.fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
    const releitura = notas.recarregarEnvios();
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([ENVIO, maisNovo]);
    await releitura;
    tela.fixture.detectChanges();
    const [corpo, opcoes] = recusaDaAPI('parte_do_envio_nao_encontrada', 404);
    pedido.flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(partes().querySelector('[role="alert"]')).toBeNull();
    expect(nomesSalvos).toEqual([]);
  });

  it('o nome do arquivo usa o processo do pedido, mesmo que outro esteja em tela na resposta', async () => {
    await abrirComOEnvio('medicina-2027');
    botoes()[1].click();
    const pedido = controller.expectOne(ROTA_DA_PARTE_2);

    const notas = tela.fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
    notas.processo.set({
      estado: 'lido',
      dados: processo({ identificadorLegivel: 'psr-2027' }),
    });
    pedido.flush(ARQUIVO_DA_PARTE, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    await tick();

    expect(nomesSalvos).toEqual(['medicina-2027-envio-2025-parte-2-de-2.txt']);
  });
});
