import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { envioAoInep } from './envios-ao-inep.testing';
import {
  botaoDeImportar,
  escolherArquivo,
  escolherLeiaute,
  secaoDaImportacao,
} from './importacao-de-notas.tela.testing';
import { importacao, problemaDaImportacao } from './importacao-de-notas.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  abrirTela,
  atenderConflitos,
  escolherEdicao,
  providersDaTela,
  ROTA_EDICAO,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';

const ROTA_LOTES = `${ROTA_EDICAO}/lotes-de-notas`;

describe('Arquivo durante a importação', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;
  let pedido: TestRequest;
  let estilos: HTMLStyleElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno');
    escolherLeiaute(tela);
    escolherArquivo(tela);
    estilos = document.createElement('style');
    estilos.textContent = '.hidden { display: none; }';
    document.head.append(estilos);
    document.body.append(tela.host);
    botaoDeImportar(tela).click();
    pedido = controller.expectOne(ROTA_LOTES);
    tela.fixture.detectChanges();
  });

  afterEach(() => {
    tela.host.remove();
    estilos.remove();
    controller.verify();
  });

  function zona(): HTMLElement {
    const elemento = secaoDaImportacao(tela).querySelector<HTMLElement>('.notas__arquivo');
    if (!elemento) throw new Error('Zona de arquivo não encontrada.');
    return elemento;
  }

  function conferirFim(): void {
    expect(botaoDeImportar(tela).hasAttribute('aria-disabled')).toBe(false);
    expect(botaoDeImportar(tela).hasAttribute('aria-describedby')).toBe(false);
    expect(zona().hasAttribute('role')).toBe(false);
    expect(zona().hasAttribute('aria-label')).toBe(false);
    expect(zona().hasAttribute('aria-describedby')).toBe(false);
    expect(document.querySelector('#notas-importacao-andamento')).toBeNull();
  }

  async function atualizarHistorico(): Promise<void> {
    await tick();
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`).flush([envioAoInep()]);
    atenderConflitos(controller);
    tela.fixture.detectChanges();
    await tick();
    controller
      .expectOne((requisicao) => requisicao.url.endsWith('/inscricoes-ainda-sem-linha'))
      .flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  function conferirDescricao(): void {
    const frase = document.querySelectorAll('#notas-importacao-andamento');
    const botao = botaoDeImportar(tela);
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('notas-importacao-andamento');
    expect(zona().getAttribute('role')).toBe('group');
    expect(zona().getAttribute('aria-label')).toBe('Arquivo de texto do INEP (.txt ou .csv)');
    expect(zona().getAttribute('aria-describedby')).toBe('notas-importacao-andamento');
    expect(frase[0]?.textContent?.trim()).toBe('Aguarde a importação das notas terminar.');
    expect(frase).toHaveLength(1);
    expect(frase[0].closest('.field__hint')).not.toBeNull();
    expect(getComputedStyle(frase[0]).display).not.toBe('none');
    expect(zona().querySelector('button')?.disabled).toBe(true);
  }

  it('descreve o campo indisponível e impede outro pedido', async () => {
    conferirDescricao();
    botaoDeImportar(tela).click();
    controller.expectNone((requisicao) => requisicao.method === 'POST');
    expect((await axe.run(zona())).violations).toEqual([]);
    pedido.flush(importacao(), { status: 201, statusText: 'Created' });
    await atualizarHistorico();
    conferirFim();
  });

  it('remove a descrição após falha', async () => {
    const [corpo, opcoes] = problemaDaImportacao(
      422,
      'uniplus.selecao.notas_do_enem.arquivo_vazio',
    );
    pedido.flush(corpo, opcoes);
    await tick();
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    conferirFim();
  });
});
