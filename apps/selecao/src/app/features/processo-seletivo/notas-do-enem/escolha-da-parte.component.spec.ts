import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { formatarDataBr } from '@uniplus/shared-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import {
  botaoDeImportar,
  campoDaParte,
  escolherParte,
  secaoDaImportacao,
} from './importacao-de-notas.tela.testing';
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

const ROTA_ENVIOS = `${ROTA_EDICAO}/envios-ao-inep`;
const RECEBIDO_EM = '2026-10-27T15:00:00Z';

const ENVIO_EM_TRES_PARTES = envioAoInep({
  partes: [
    parteDoEnvio(1, { recebidoEm: [RECEBIDO_EM] }),
    parteDoEnvio(2),
    parteDoEnvio(3, { totalDeCpfs: 1 }),
  ],
});

describe('EscolhaDaParteComponent', () => {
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

  it('com várias partes, o campo é obrigatório, sem pré-seleção, e cada opção diz a situação da parte', async () => {
    await abrirComEnvios([ENVIO_EM_TRES_PARTES]);

    const campo = campoDaParte(tela);
    expect(campo?.value).toBe('');
    expect(
      secaoDaImportacao(tela).querySelector('label[for="notas-parte-retorno"]')?.className,
    ).toContain('is-required');
    expect(Array.from(campo?.options ?? [], (opcao) => opcao.text.trim())).toEqual([
      'Selecione a parte',
      `Parte 1 de 3, 1.000 CPFs, recebido em ${formatarDataBr(RECEBIDO_EM, 'short')}`,
      'Parte 2 de 3, 1.000 CPFs, retorno pendente',
      'Parte 3 de 3, 1 CPF, retorno pendente',
    ]);
  });

  it('diz em texto qual é o último envio, quantos CPFs levou e em quantas partes', async () => {
    await abrirComEnvios([ENVIO_EM_TRES_PARTES]);

    expect(textoDaSecao()).toContain(
      `Último envio, gerado em ${formatarDataBr(ENVIO_EM_TRES_PARTES.geradoEm, 'datetime')}: 2.001 CPFs em 3 partes`,
    );
  });

  it('o texto do último envio descreve o campo da parte para o leitor de tela', async () => {
    await abrirComEnvios([ENVIO_EM_TRES_PARTES]);

    const ids = campoDaParte(tela)?.getAttribute('aria-describedby')?.split(' ') ?? [];

    expect(ids).toContain('notas-parte-retorno-envio');
    expect(
      secaoDaImportacao(tela).querySelector('#notas-parte-retorno-envio')?.textContent,
    ).toContain('Último envio');
  });

  it('com uma parte só, ela já vale: o campo não aparece e o envio continua descrito', async () => {
    await abrirComEnvios([envioAoInep({ partes: [parteDoEnvio(1, { totalDeCpfs: 1 })] })]);

    expect(campoDaParte(tela)).toBeNull();
    expect(textoDaSecao()).toContain(': 1 CPF em 1 parte');
    expect(botaoDeImportar(tela).getAttribute('aria-disabled')).toBeNull();
  });

  it('sem envio na edição, explica o que fazer e o botão fica desativado e descrito pelo texto', async () => {
    await abrirComEnvios([]);

    const ajuda = secaoDaImportacao(tela).querySelector('#notas-importacao-sem-envio');
    expect(campoDaParte(tela)).toBeNull();
    expect(ajuda?.textContent).toContain(
      'Gere o envio ao INEP desta edição antes de importar o retorno',
    );
    expect(botaoDeImportar(tela).getAttribute('aria-disabled')).toBe('true');
    expect(botaoDeImportar(tela).getAttribute('aria-describedby')).toBe(
      'notas-importacao-sem-envio',
    );
  });

  it('enquanto os envios são lidos, mostra a espera e mantém o botão desativado', async () => {
    tela = await abrirTela(controller);
    const select = tela.host.querySelector<HTMLSelectElement>('#notas-edicao-retorno');
    if (select === null) throw new Error('O seletor de edição não foi renderizado.');
    select.value = '2025';
    select.dispatchEvent(new Event('change'));
    tela.fixture.detectChanges();

    expect(textoDaSecao()).toContain('Carregando os envios…');
    expect(botaoDeImportar(tela).getAttribute('aria-disabled')).toBe('true');
    controller.expectOne(`${ROTA_EDICAO}/lotes-de-notas`).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_EM_TRES_PARTES]);
    await tick();
    controller.expectOne((r) => r.url.endsWith('/inscricoes-ainda-sem-linha')).flush([]);
  });

  it('a falha ao ler os envios oferece tentar de novo e relê só os envios da importação', async () => {
    tela = await abrirTela(controller);
    const select = tela.host.querySelector<HTMLSelectElement>('#notas-edicao-retorno');
    if (select === null) throw new Error('O seletor de edição não foi renderizado.');
    select.value = '2025';
    select.dispatchEvent(new Event('change'));
    controller.expectOne(`${ROTA_EDICAO}/lotes-de-notas`).flush([]);
    controller
      .expectOne(ROTA_ENVIOS)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller.expectOne((r) => r.url.endsWith('/inscricoes-ainda-sem-linha')).flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(textoDaSecao()).toContain('Não foi possível carregar os envios');

    const tentar = Array.from(secaoDaImportacao(tela).querySelectorAll('button')).find(
      (botao) => botao.textContent?.trim() === 'Tentar novamente',
    );
    tentar?.click();
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_EM_TRES_PARTES]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    expect(campoDaParte(tela)).not.toBeNull();
  });

  it('um envio mais novo na leitura seguinte desfaz a escolha da parte', async () => {
    await abrirComEnvios([ENVIO_EM_TRES_PARTES]);
    escolherParte(tela, 2);
    expect(campoDaParte(tela)?.value).toBe('2');

    const maisNovo = envioAoInep({
      id: '01960000-0000-7000-0000-000000000611',
      geradoEm: '2026-11-02T12:00:00Z',
      partes: [parteDoEnvio(1), parteDoEnvio(2)],
    });
    const nova = tela.fixture.debugElement.injector
      .get(NotasDoEnemDoProcesso)
      .recarregarEnviosDoRetorno();
    controller.expectOne(ROTA_ENVIOS).flush([ENVIO_EM_TRES_PARTES, maisNovo]);
    await nova;
    tela.fixture.detectChanges();

    expect(campoDaParte(tela)?.value).toBe('');
  });
});
