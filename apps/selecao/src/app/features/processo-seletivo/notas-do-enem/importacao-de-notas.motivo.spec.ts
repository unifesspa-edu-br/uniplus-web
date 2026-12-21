import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { botaoDeImportar, secaoDaImportacao } from './importacao-de-notas.tela.testing';
import { NotasDoEnemPage } from './notas-do-enem.page';
import {
  abrirTela,
  atenderConflitos,
  escolherEdicao,
  providersDaTela,
  ROTA_EDICAO,
  selecionarEdicao,
  tick,
  type TelaAberta,
} from './notas-do-enem.testing';
import {
  MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO,
  MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS,
  MOTIVO_DA_IMPORTACAO_SEM_EDICAO,
  MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO,
} from './motivo-da-importacao-das-notas';

describe('Motivo da importação', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
    tela = await abrirTela(controller);
  });
  afterEach(() => {
    tela.host.remove();
    controller.verify();
  });

  function conferir(motivo: { id: string }, texto: string): void {
    const botao = botaoDeImportar(tela);
    const frases = tela.host.querySelectorAll(`[id="${motivo.id}"]`);
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe(motivo.id);
    expect(frases).toHaveLength(1);
    expect(frases[0].textContent?.trim()).toBe(texto);
    expect(frases[0].closest('.field__hint')).not.toBeNull();
    botao.click();
    controller.expectNone((pedido) => pedido.method === 'POST');
  }

  function iniciarLeitura(): void {
    selecionarEdicao(tela.host, 'retorno', '2025');
    tela.fixture.detectChanges();
  }

  async function concluirLeitura(comFalha: boolean): Promise<void> {
    controller.expectOne(`${ROTA_EDICAO}/lotes-de-notas`).flush([]);
    atenderConflitos(controller);
    const pedido = controller.expectOne(`${ROTA_EDICAO}/envios-ao-inep`);
    if (comFalha) pedido.flush(null, { status: 503, statusText: 'Service Unavailable' });
    else pedido.flush([]);
    await tick();
    controller
      .expectOne((requisicao) => requisicao.url.endsWith('/inscricoes-ainda-sem-linha'))
      .flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  it('explica a falta de edição', () => {
    conferir(MOTIVO_DA_IMPORTACAO_SEM_EDICAO, 'Escolha a edição do ENEM para importar.');
  });

  it('prioriza a falta de edição durante a leitura', async () => {
    const notas = tela.fixture.debugElement.injector.get(NotasDoEnemDoProcesso);
    const escolhido = vi.spyOn(notas, 'escolhidoDeRetorno').mockReturnValue(null);
    iniciarLeitura();
    conferir(MOTIVO_DA_IMPORTACAO_SEM_EDICAO, 'Escolha a edição do ENEM para importar.');
    escolhido.mockRestore();
    await concluirLeitura(false);
  });

  it('não apresenta violações no botão indisponível', async () => {
    document.body.append(tela.host);
    const resultado = await axe.run(botaoDeImportar(tela));
    expect(resultado.violations).toEqual([]);
  });

  it('explica a leitura dos envios', async () => {
    iniciarLeitura();
    conferir(
      MOTIVO_DA_IMPORTACAO_COM_ENVIOS_CARREGANDO,
      'Aguarde a lista de envios ao INEP carregar.',
    );
    await concluirLeitura(false);
  });

  it('explica a falha dos envios', async () => {
    iniciarLeitura();
    await concluirLeitura(true);
    conferir(
      MOTIVO_DA_IMPORTACAO_COM_FALHA_NOS_ENVIOS,
      'Não foi possível carregar a lista de envios ao INEP. Use «Tentar novamente» no aviso acima.',
    );
  });

  it('explica a ausência de envio', async () => {
    await escolherEdicao(controller, tela, 'retorno', '2025', [], []);
    conferir(
      MOTIVO_DA_IMPORTACAO_SEM_ENVIO_GERADO,
      'Gere o envio ao INEP desta edição antes de importar o retorno.',
    );
  });

  it('permite importar quando há envio', async () => {
    await escolherEdicao(controller, tela, 'retorno');
    const botao = botaoDeImportar(tela);
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    expect(secaoDaImportacao(tela).querySelector('sel-motivo-da-indisponibilidade')).toBeNull();
  });
});
