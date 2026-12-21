import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NotasDoEnemPage } from './notas-do-enem.page';
import { ROTA_EDICAO, abrirTela, escolherEdicao, providersDaTela } from './notas-do-enem.testing';

const NS = 'uniplus.selecao.notas_do_enem.';

describe('ImportacaoDeNotasComponent: recusa estrutural', () => {
  let controller: HttpTestingController;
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

  it.each([
    ['arquivo_fora_do_leiaute', { linha: 12, coluna: 7 }, 'Linha 12, coluna 7.'],
    ['arquivo_fora_do_leiaute', { linha: 12 }, 'Linha 12.'],
    ['arquivo_fora_do_leiaute', undefined, null],
    ['codigo_de_situacao_desconhecido', { linha: 12, coluna: 7 }, 'Linha 12, coluna 7.'],
    ['codigo_de_situacao_desconhecido', { linha: 12 }, 'Linha 12.'],
    ['codigo_de_situacao_desconhecido', undefined, null],
  ])('mostra %s com a posição recebida', async (codigo, posicao, detalhe) => {
    const tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno');
    const secao = tela.host.querySelector<HTMLElement>('sel-importacao-de-notas');
    if (!secao) throw new Error('Seção de importação ausente.');
    const select = secao.querySelector<HTMLSelectElement>('#notas-leiaute-retorno');
    if (!select) throw new Error('Seletor de leiaute ausente.');
    select.value = 'RETORNO_20|v1';
    select.dispatchEvent(new Event('change'));
    const input = secao.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('Campo de arquivo ausente.');
    Object.defineProperty(input, 'files', {
      value: [new File(['teste'], 'retorno.txt')],
      configurable: true,
    });
    input.dispatchEvent(new Event('change'));
    tela.fixture.detectChanges();
    const botao = Array.from(secao.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Importar notas',
    );
    if (!botao) throw new Error('Botão de importação ausente.');
    botao.click();
    const causa = {
      field: 'arquivo',
      code: `${NS}${codigo}`,
      message: 'Mensagem original da API.',
      ...(posicao && { posicaoNoArquivo: posicao }),
    };
    controller.expectOne(`${ROTA_EDICAO}/lotes-de-notas`).flush(
      JSON.stringify({
        type: 'about:blank',
        title: 'Arquivo inválido',
        status: 422,
        code: `${NS}outro`,
        traceId: '0af7651916cd43dd8448eb211c80319c',
        detail: 'Linha 99, coluna 99.',
        errors: [causa],
      }),
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(secao.textContent).toContain('Arquivo inválido');
    expect(secao.textContent).toContain('Mensagem original da API.');
    expect(secao.textContent).toContain(`${NS}${codigo}`);
    expect(secao.textContent).not.toContain('Linha 99');
    if (detalhe) expect(secao.textContent).toContain(detalhe);
    else expect(secao.textContent).not.toContain('Linha 12');
  });
});
