import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ModoDaPublicacao } from './modo-da-publicacao';
import {
  DOCUMENTO_PRINCIPAL,
  item,
  POLITICA,
  PRINCIPAL,
  problema,
  ROTA_DOCUMENTOS_DA_FASE,
  TelaDePublicarDocumento,
  tick,
} from './publicar-documento.component.testing';

const DA_FASE: ModoDaPublicacao = {
  tipo: 'previsto',
  item: item(),
  faseId: 'fase-1',
  politica: POLITICA,
  corrigido: null,
};
const ROTA_DO_ARQUIVO = `${ROTA_DOCUMENTOS_DA_FASE}/${DOCUMENTO_PRINCIPAL}`;

function responderComTempoEsgotado(pedido: TestRequest): void {
  const resposta = problema(408, 'uniplus.tempo_esgotado', 'Tempo esgotado');
  pedido.flush(resposta.body, resposta.opts);
}

describe('PublicarDocumentoComponent — arquivos do item de uma fase', () => {
  let tela: TelaDePublicarDocumento;

  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });

  afterEach(() => {
    try {
      tela.controller.verify();
    } finally {
      vi.restoreAllMocks();
      TestBed.resetTestingModule();
    }
  });

  async function abrirComArquivo(modo: ModoDaPublicacao): Promise<void> {
    await tela.abrir(modo);
    await tela.enviar(PRINCIPAL, 'lista.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
  }

  const botaoDoArquivo = (rotulo: string) =>
    tela.host.querySelector<HTMLButtonElement>(`[aria-label^="${rotulo} lista.pdf"]`);

  /** A aba que o clique abre antes de o acesso chegar. */
  function espiarAba(): Window {
    const aba = { close: vi.fn(), location: { href: '' }, opener: {} } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(aba);
    return aba;
  }

  async function abrirProntoParaPublicar(): Promise<void> {
    await abrirComArquivo(DA_FASE);
    tela.preencher({ assinante: 'Pró-reitoria de Ensino' });
    tela.clicar('#pub-politica');
  }

  async function removerRecebendo(responder: (pedido: TestRequest) => void): Promise<void> {
    await clicarNoArquivo('Remover');
    responder(tela.controller.expectOne(ROTA_DO_ARQUIVO));
    await tick();
    tela.fixture.detectChanges();
  }

  function reabrirEmOutraFase(): void {
    for (const [entrada, valor] of [
      ['aberto', false],
      ['modo', { ...DA_FASE, faseId: 'fase-2' }],
      ['aberto', true],
    ] as const) {
      tela.fixture.componentRef.setInput(entrada, valor);
      tela.fixture.detectChanges();
    }
  }

  async function clicarNoArquivo(rotulo: string): Promise<void> {
    botaoDoArquivo(rotulo)?.click();
    await tick();
    tela.fixture.detectChanges();
  }

  it('mostra junto do arquivo a recusa da fase ao envio, com a mensagem da API', async () => {
    await tela.abrir(DA_FASE);
    const motivo = 'Sem permissão de publicar na unidade da fase';

    await tela.iniciarERecusar(
      PRINCIPAL,
      'lista.pdf',
      problema(403, 'uniplus.auth.forbidden', motivo),
    );

    const erro = tela.host.querySelector('[aria-labelledby="pub-principal-titulo"] .field__error');
    expect(erro?.textContent).toContain(motivo);
  });

  it('apaga o arquivo pela rota da fase e o tira da lista', async () => {
    await abrirComArquivo(DA_FASE);

    await clicarNoArquivo('Remover');
    const pedido = tela.controller.expectOne(ROTA_DO_ARQUIVO);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await tick();
    tela.fixture.detectChanges();

    expect(pedido.request.method).toBe('DELETE');
    expect(botaoDoArquivo('Remover')).toBeNull();
  });

  it('mantém o arquivo e diz o motivo quando a fase recusa apagá-lo', async () => {
    await abrirComArquivo(DA_FASE);

    await clicarNoArquivo('Remover');
    const recusa = problema(422, 'uniplus.selecao.documento_a_publicar.em_uso', 'Já publicado');
    tela.controller.expectOne(ROTA_DO_ARQUIVO).flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();

    expect(botaoDoArquivo('Remover')).not.toBeNull();
    expect(tela.host.textContent).toContain('Já publicado');
  });

  it('tira da lista o arquivo que já não existe no servidor', async () => {
    await abrirComArquivo(DA_FASE);

    await clicarNoArquivo('Remover');
    const recusa = problema(404, 'uniplus.selecao.documento_a_publicar.nao_encontrado', 'Sumiu');
    tela.controller.expectOne(ROTA_DO_ARQUIVO).flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();

    expect(botaoDoArquivo('Remover')).toBeNull();
  });

  it.each([
    ['sem resposta', (pedido: TestRequest) => pedido.error(new ProgressEvent('error'))],
    ['com o tempo esgotado', (pedido: TestRequest) => responderComTempoEsgotado(pedido)],
  ])('remoção %s: não publica com o arquivo e deixa remover de novo', async (_, falhar) => {
    await abrirProntoParaPublicar();

    await removerRecebendo(falhar);
    tela.clicar('button[type="submit"]');

    expect(tela.confirmando()).toBe(false);
    expect(tela.host.textContent).toContain('Não foi possível confirmar se o arquivo foi removido');
    expect(botaoDoArquivo('Remover')).not.toBeNull();
  });

  it('a recusa depois de uma remoção sem resposta não libera o arquivo', async () => {
    await abrirProntoParaPublicar();
    await removerRecebendo((pedido) => pedido.error(new ProgressEvent('error')));
    const recusa = problema(403, 'uniplus.auth.forbidden', 'Sem permissão');

    await removerRecebendo((pedido) => pedido.flush(recusa.body, recusa.opts));
    tela.clicar('button[type="submit"]');

    expect(tela.confirmando()).toBe(false);
    expect(tela.host.textContent).toContain('Sem permissão');
  });

  it('não oferece repetir o envio do arquivo que está sendo apagado', async () => {
    await tela.abrir(DA_FASE);
    await tela.enviarComQueda(PRINCIPAL, 'lista.pdf', DOCUMENTO_PRINCIPAL);
    expect(botaoDoArquivo('Tentar novamente: enviar')).not.toBeNull();

    await clicarNoArquivo('Remover');

    expect(botaoDoArquivo('Tentar novamente: enviar')).toBeNull();
    tela.controller.expectOne(ROTA_DO_ARQUIVO).flush(null, { status: 204, statusText: 'No' });
    await tick();
  });

  it('não abre a resposta que chega depois de o formulário ser reaberto', async () => {
    const aba = espiarAba();
    await abrirComArquivo(DA_FASE);
    await clicarNoArquivo('Baixar');

    reabrirEmOutraFase();
    tela.controller.expectOne(`${ROTA_DO_ARQUIVO}/acesso`).flush({ url: 'https://exemplo/a' });
    await tick();

    expect(aba.location.href).toBe('');
    expect(aba.close).toHaveBeenCalled();
  });

  it('a abertura sem resposta não impede abrir no formulário seguinte', async () => {
    espiarAba();
    await abrirComArquivo({ ...DA_FASE });
    await clicarNoArquivo('Baixar');
    reabrirEmOutraFase();
    tela.rotaDosDocumentos = ROTA_DOCUMENTOS_DA_FASE.replace('fase-1', 'fase-2');
    await tela.enviar(PRINCIPAL, 'lista.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');

    await clicarNoArquivo('Baixar');

    expect(tela.controller.match((r) => r.url.endsWith('/acesso'))).toHaveLength(2);
  });

  it('abre pela rota da fase o arquivo já enviado', async () => {
    const aba = espiarAba();
    await abrirComArquivo(DA_FASE);

    await clicarNoArquivo('Baixar');
    tela.controller.expectOne(`${ROTA_DO_ARQUIVO}/acesso`).flush({ url: 'https://exemplo/a' });
    await tick();

    expect(aba.location.href).toBe('https://exemplo/a');
  });

  it('no ato avulso só tira da lista, sem pedir nada, e não oferece abrir', async () => {
    await abrirComArquivo({ tipo: 'avulso' });

    expect(botaoDoArquivo('Baixar')).toBeNull();
    await clicarNoArquivo('Remover');

    expect(botaoDoArquivo('Remover')).toBeNull();
  });
});
