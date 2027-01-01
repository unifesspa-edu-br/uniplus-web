import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ENDERECO_DE_ENVIO_VENCIDO, SignedUploadClient } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PedidosDeConcessaoApi } from '@uniplus/shared-data/autorizacao';
import { AnexoDoPedidoService, type DesfechoDoAnexo } from './anexo-do-pedido.service';
import { SITUACAO_DO_ANEXO, ok, recusa } from './testes';

const PARA_ENVIO = {
  id: 'anexo-1',
  situacao: SITUACAO_DO_ANEXO.AGUARDANDO_ENVIO,
  urlDeEnvio: 'https://armazenamento.exemplo.test/put',
  tipoDeMidia: 'application/pdf',
  expiraEm: '2999-01-01T00:00:00Z',
};

describe('AnexoDoPedidoService', () => {
  const api = {
    iniciarAnexo: vi.fn(),
    confirmarAnexo: vi.fn(),
    acessoAoAnexo: vi.fn(),
  };
  const armazenamento = { enviar: vi.fn() };
  const arquivo = new File(['%PDF'], 'designacao.pdf', { type: 'application/pdf' });

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: PedidosDeConcessaoApi, useValue: api },
        { provide: SignedUploadClient, useValue: armazenamento },
      ],
    });
  });

  it('registra, envia ao armazenamento e confirma com o ETag', async () => {
    api.iniciarAnexo.mockReturnValue(of(ok(PARA_ENVIO)));
    armazenamento.enviar.mockReturnValue(
      of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: '"abc"' }) })),
    );
    api.confirmarAnexo.mockReturnValue(of(ok({ id: 'anexo-1' })));
    const fases: string[] = [];

    const desfecho = await TestBed.inject(AnexoDoPedidoService).anexar('p1', arquivo, (fase) =>
      fases.push(fase),
    );

    expect(desfecho).toEqual({ ok: true });
    expect(api.confirmarAnexo.mock.calls[0]?.slice(0, 3)).toEqual(['p1', 'anexo-1', '"abc"']);
    expect(fases).toEqual(expect.arrayContaining(['registrando', 'confirmando']));
  });

  it('avisa o envio antes do PUT: a queda sem nenhum progresso não parece falha do registro', async () => {
    api.iniciarAnexo.mockReturnValue(of(ok(PARA_ENVIO)));
    armazenamento.enviar.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const fases: string[] = [];

    const desfecho = await TestBed.inject(AnexoDoPedidoService).anexar('p1', arquivo, (fase) =>
      fases.push(fase),
    );

    expect(desfecho.ok).toBe(false);
    expect(fases).toEqual(['registrando', 'enviando']);
  });

  it('informa o tamanho do arquivo ao registrar o anexo', async () => {
    api.iniciarAnexo.mockReturnValue(of(recusa('uniplus.autorizacao.pedido.anexo_invalido')));

    await TestBed.inject(AnexoDoPedidoService).anexar('p1', arquivo, () => undefined);

    expect(api.iniciarAnexo.mock.calls[0]?.slice(0, 2)).toEqual(['p1', arquivo.size]);
  });

  it('resposta do armazenamento sem ETag é falha do envio e não chega à confirmação', async () => {
    api.iniciarAnexo.mockReturnValue(of(ok(PARA_ENVIO)));
    armazenamento.enviar.mockReturnValue(of(new HttpResponse({ status: 200 })));

    const desfecho = await TestBed.inject(AnexoDoPedidoService).anexar(
      'p1',
      arquivo,
      () => undefined,
    );

    expect(desfecho).toEqual({
      ok: false,
      mensagem: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    });
    expect(api.confirmarAnexo).not.toHaveBeenCalled();
  });

  it('ETag vazio impede a confirmação do anexo', async () => {
    api.iniciarAnexo.mockReturnValue(of(ok(PARA_ENVIO)));
    armazenamento.enviar.mockReturnValue(
      of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: '' }) })),
    );

    const desfecho = await TestBed.inject(AnexoDoPedidoService).anexar(
      'p1',
      arquivo,
      () => undefined,
    );

    expect(desfecho).toEqual({
      ok: false,
      mensagem: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    });
    expect(api.confirmarAnexo).not.toHaveBeenCalled();
  });

  it('devolve a recusa da API quando o registro é recusado', async () => {
    api.iniciarAnexo.mockReturnValue(of(recusa('uniplus.autorizacao.pedido.anexo_invalido')));

    const desfecho = await TestBed.inject(AnexoDoPedidoService).anexar(
      'p1',
      arquivo,
      () => undefined,
    );

    expect(desfecho).toMatchObject({ ok: false, problema: { title: 'Recusado', status: 422 } });
    expect(armazenamento.enviar).not.toHaveBeenCalled();
  });

  it('devolve a recusa sem avisar; a 4xx fica na mensagem e só a 5xx vira notificação ao traduzir', async () => {
    const notificacoes = TestBed.inject(NotificationService);
    const servico = TestBed.inject(AnexoDoPedidoService);
    api.iniciarAnexo.mockReturnValueOnce(of(recusa('uniplus.autorizacao.pedido.anexo_invalido')));

    const recusa4xx = await servico.anexar('p1', arquivo, () => undefined);
    expect(notificacoes.notifications()).toEqual([]);
    if (recusa4xx.ok) throw new Error('deveria recusar');
    expect(servico.textoDaFalha(recusa4xx)).toBe('Recusado');
    expect(notificacoes.notifications()).toEqual([]);

    api.iniciarAnexo.mockReturnValueOnce(
      of(recusa('uniplus.internal.unexpected', 503, 'Indisponível')),
    );
    const recusa5xx = await servico.anexar('p1', arquivo, () => undefined);
    expect(notificacoes.notifications()).toEqual([]);
    if (recusa5xx.ok) throw new Error('deveria recusar');
    expect(servico.textoDaFalha(recusa5xx)).toBe('Indisponível');
    expect(notificacoes.notifications()).toHaveLength(1);
    expect(notificacoes.notifications()[0]).toMatchObject({ type: 'error', title: 'Indisponível' });
  });

  it('explica a falha do armazenamento e a URL vencida', async () => {
    api.iniciarAnexo.mockReturnValue(of(ok(PARA_ENVIO)));
    const servico = TestBed.inject(AnexoDoPedidoService);

    armazenamento.enviar.mockReturnValue(throwError(() => ({ status: 0 })));
    expect(await servico.anexar('p1', arquivo, () => undefined)).toEqual({
      ok: false,
      mensagem: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    });

    armazenamento.enviar.mockReturnValue(throwError(() => ({ status: 403 })));
    expect(await servico.anexar('p1', arquivo, () => undefined)).toEqual({
      ok: false,
      mensagem: ENDERECO_DE_ENVIO_VENCIDO,
    });
  });

  it('devolve a recusa da confirmação', async () => {
    api.iniciarAnexo.mockReturnValue(of(ok(PARA_ENVIO)));
    armazenamento.enviar.mockReturnValue(
      of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: '"abc"' }) })),
    );
    api.confirmarAnexo.mockReturnValue(of(recusa('uniplus.x', 409, 'Conflito')));

    const desfecho = await TestBed.inject(AnexoDoPedidoService).anexar(
      'p1',
      arquivo,
      () => undefined,
    );

    expect(desfecho).toMatchObject({ ok: false, problema: { title: 'Conflito', status: 409 } });
  });

  it('abre o anexo verificado em aba nova, sem guardar a URL', async () => {
    const aba = { opener: {}, location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    api.acessoAoAnexo.mockReturnValue(of(ok({ url: 'https://armazenamento.exemplo.test/get' })));

    const desfecho = await TestBed.inject(AnexoDoPedidoService).abrir('p1', 'a1', () => true);

    expect(desfecho).toBe('aberta');
    expect(aba.location.href).toBe('https://armazenamento.exemplo.test/get');
  });

  it('informa o bloqueio de janelas e a recusa da API ao abrir', async () => {
    const servico = TestBed.inject(AnexoDoPedidoService);
    const abrir = vi.spyOn(window, 'open');

    abrir.mockReturnValue(null);
    expect(await servico.abrir('p1', 'a1', () => true)).toBe('bloqueada');

    const aba = { opener: {}, location: { href: '' }, close: vi.fn() };
    abrir.mockReturnValue(aba as unknown as Window);
    api.acessoAoAnexo.mockReturnValue(
      of(recusa('uniplus.autorizacao.pedido.anexo_nao_verificado')),
    );
    expect(await servico.abrir('p1', 'a1', () => true)).toEqual({ recusa: 'Recusado' });
  });

  describe('repetição depois de resposta sem desfecho', () => {
    it('registro sem resposta repete a mesma identificação ao tentar de novo', async () => {
      caminhoComSucesso();
      api.iniciarAnexo.mockReturnValueOnce(of(semRespostaDeRede()));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(2);
      expect(api.iniciarAnexo.mock.calls.map((chamada) => chamada.slice(0, 2))).toEqual([
        ['p1', arquivo.size],
        ['p1', arquivo.size],
      ]);
      expect(chaveDoRegistro(0)).toBe(chaveDoRegistro(1));
      expect(api.confirmarAnexo).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['falha de rede', semRespostaDeRede()],
      ['falha do servidor', semRespostaDoServidor()],
    ])('confirmação sem resposta (%s) repete só a confirmação', async (_, semResposta) => {
      caminhoComSucesso();
      api.confirmarAnexo.mockReturnValueOnce(of(semResposta));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(1);
      expect(armazenamento.enviar).toHaveBeenCalledTimes(1);
      expect(api.confirmarAnexo).toHaveBeenCalledTimes(2);
      expect(api.confirmarAnexo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
        ['p1', 'anexo-1', '"abc"'],
        ['p1', 'anexo-1', '"abc"'],
      ]);
      expect(chaveDaConfirmacao(0)).toBe(chaveDaConfirmacao(1));
    });

    it('recusa 4xx do registro faz a tentativa seguinte usar chave nova', async () => {
      caminhoComSucesso();
      api.iniciarAnexo.mockReturnValueOnce(of(recusa('uniplus.autorizacao.pedido.anexo_invalido')));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
    });

    it('recusa 4xx da confirmação recomeça o anexo com chave nova', async () => {
      caminhoComSucesso();
      api.confirmarAnexo.mockReturnValueOnce(of(recusa('uniplus.x', 409, 'Conflito')));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(2);
      expect(armazenamento.enviar).toHaveBeenCalledTimes(2);
      expect(chaveDaConfirmacao(0)).not.toBe(chaveDaConfirmacao(1));
    });

    it('depois do sucesso, a tentativa seguinte é um pedido novo com chave nova', async () => {
      caminhoComSucesso();

      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(2);
      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
      expect(chaveDaConfirmacao(0)).not.toBe(chaveDaConfirmacao(1));
    });

    it('outro arquivo do mesmo pedido usa identificação nova, sem aproveitar a pendência', async () => {
      const outro = new File(['%PDF-2'], 'certificado.pdf', { type: 'application/pdf' });
      caminhoComSucesso();
      api.confirmarAnexo.mockReturnValueOnce(of(semRespostaDeRede()));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p1', outro)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(2);
      expect(armazenamento.enviar).toHaveBeenCalledTimes(2);
      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
      expect(chaveDaConfirmacao(0)).not.toBe(chaveDaConfirmacao(1));
    });

    it('pendência em um pedido, envio em outro e volta ao primeiro', async () => {
      const outro = new File(['%PDF-2'], 'certificado.pdf', { type: 'application/pdf' });
      caminhoComSucesso();
      api.confirmarAnexo.mockReturnValueOnce(of(semRespostaDeRede()));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p2', outro)).toEqual({ ok: true });
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(2);
      expect(api.confirmarAnexo).toHaveBeenCalledTimes(3);
      expect(api.confirmarAnexo.mock.calls[2]?.slice(0, 3)).toEqual(['p1', 'anexo-1', '"abc"']);
      expect(chaveDaConfirmacao(0)).toBe(chaveDaConfirmacao(2));
      expect(chaveDaConfirmacao(1)).not.toBe(chaveDaConfirmacao(0));
    });

    it('falha no armazenamento com registro respondido recomeça com registro novo', async () => {
      caminhoComSucesso();
      armazenamento.enviar.mockReturnValueOnce(throwError(() => ({ status: 0 })));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(2);
      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
      expect(api.confirmarAnexo).toHaveBeenCalledTimes(1);
    });

    it('registro sem resposta, repetição com sucesso e confirmação sem resposta seguem com a mesma chave', async () => {
      caminhoComSucesso();
      api.iniciarAnexo.mockReturnValueOnce(of(semRespostaDeRede()));
      api.confirmarAnexo.mockReturnValueOnce(of(semRespostaDeRede()));

      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect((await anexarDoPedido('p1', arquivo)).ok).toBe(false);
      expect(await anexarDoPedido('p1', arquivo)).toEqual({ ok: true });

      expect(api.iniciarAnexo).toHaveBeenCalledTimes(2);
      expect(chaveDoRegistro(0)).toBe(chaveDoRegistro(1));
      expect(armazenamento.enviar).toHaveBeenCalledTimes(1);
      expect(api.confirmarAnexo).toHaveBeenCalledTimes(2);
      expect(api.confirmarAnexo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
        ['p1', 'anexo-1', '"abc"'],
        ['p1', 'anexo-1', '"abc"'],
      ]);
      expect(chaveDaConfirmacao(0)).toBe(chaveDaConfirmacao(1));
    });
  });

  function semRespostaDeRede() {
    return recusa('uniplus.client.network_error', 0);
  }

  function semRespostaDoServidor() {
    return recusa('uniplus.indisponivel', 503);
  }

  function caminhoComSucesso() {
    api.iniciarAnexo.mockReturnValue(of(ok(PARA_ENVIO)));
    armazenamento.enviar.mockReturnValue(
      of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: '"abc"' }) })),
    );
    api.confirmarAnexo.mockReturnValue(of(ok({ id: 'anexo-1' })));
  }

  function anexarDoPedido(pedidoId: string, arquivoDoPedido: File): Promise<DesfechoDoAnexo> {
    return TestBed.inject(AnexoDoPedidoService).anexar(pedidoId, arquivoDoPedido, () => undefined);
  }

  function chaveDoRegistro(indice: number): string {
    return api.iniciarAnexo.mock.calls[indice].at(-1).get(IDEMPOTENCY_KEY_TOKEN);
  }

  function chaveDaConfirmacao(indice: number): string {
    return api.confirmarAnexo.mock.calls[indice].at(-1).get(IDEMPOTENCY_KEY_TOKEN);
  }
});
