import { Injector, afterNextRender } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
import { EnvioDoAssinado } from '../documento-gerado/envio-do-assinado.service';
import {
  ArquivosNaTela,
  arquivo,
  documentoCom,
  planilha,
  DO_DOCUMENTO,
} from './arquivos-para-assinar.testing';

describe('Arquivos assinados na tela', () => {
  let tela: ArquivosNaTela;
  beforeEach(() => {
    vi.useFakeTimers();
    tela = new ArquivosNaTela();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    tela.controller.verify();
  });

  it('não oferece envio nem lista quando os campos não vieram', async () => {
    const pdf = arquivo(1);
    Reflect.deleteProperty(pdf, 'assinado');
    Reflect.deleteProperty(pdf, 'assinadoConfirmado');
    await tela.abrir(documentoCom({ arquivos: [pdf] }));
    expect(tela.host().querySelector('sel-assinado-da-parte')).toBeNull();
    expect(tela.texto()).not.toContain('O que falta');
  });

  it('oferece envio somente para PDF e lista os que não têm confirmação', async () => {
    const pdf = { ...arquivo(1), assinado: null, assinadoConfirmado: null };
    await tela.abrir(documentoCom({ arquivos: [pdf, planilha(2)] }));
    expect(tela.host().querySelectorAll('sel-assinado-da-parte')).toHaveLength(1);
    expect(tela.texto()).toContain('PDFs sem assinado confirmado:');
    expect(tela.texto()).toContain(pdf.nome);
  });

  it('informa quando todos os PDFs têm assinado confirmado', async () => {
    const pdf = {
      ...arquivo(1),
      assinado: null,
      assinadoConfirmado: { id: 'assinado-1', confirmadoEm: '' },
    };
    await tela.abrir(documentoCom({ arquivos: [pdf] }));
    expect(tela.texto()).toContain('Todos os PDFs têm assinado confirmado.');
  });

  it('não oferece envio nem lista sem permissão para abrir arquivos', async () => {
    const pdf = { ...arquivo(1), assinado: null, assinadoConfirmado: null };
    await tela.abrir(documentoCom({ arquivos: [pdf] }), false);
    tela.controller
      .expectOne(DO_DOCUMENTO)
      .flush(documentoCom({ arquivos: [pdf], contaPodeAbrirArquivos: false }));
    await tela.estabilizar();
    expect(tela.host().querySelector('sel-assinado-da-parte')).toBeNull();
    expect(tela.texto()).not.toContain('O que falta');
  });

  it('encaminha o PDF escolhido e mostra a recusa do envio na parte', async () => {
    const pdf = { ...arquivo(1), assinado: null, assinadoConfirmado: null };
    await tela.abrir(documentoCom({ arquivos: [pdf] }));
    const campo = tela.host().querySelector('input[type="file"]') as HTMLInputElement;
    const escolhido = new File(['pdf'], 'assinado.pdf', { type: 'application/pdf' });
    Object.defineProperty(campo, 'files', { value: { item: () => escolhido } });
    campo.dispatchEvent(new Event('change'));
    await tela.estabilizar();
    await tela.clicar('Enviar assinado de anexo-i-parte-1.pdf');
    tela.controller.expectOne(`${DO_DOCUMENTO}/arquivos/arquivo-1/assinado`).flush(
      {
        type: 'about:blank',
        title: 'Arquivo recusado',
        status: 422,
        code: 'recusa',
        traceId: '',
      },
      {
        status: 422,
        statusText: 'recusa',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await tela.estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documentoCom({ arquivos: [pdf] }));
    await tela.estabilizar();
    expect(tela.texto().split('Arquivo recusado')).toHaveLength(2);
    tela.fixture.componentRef.setInput('documento', documentoCom({ arquivos: [pdf] }));
    await tela.estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documentoCom({ arquivos: [pdf] }));
    await tela.estabilizar();
    expect(tela.texto()).toContain('Arquivo recusado');
  });

  it('reabre apenas quando muda o processo, produto ou documento', async () => {
    const documento = documentoCom();
    await tela.abrir(documento);
    const envio = tela.fixture.debugElement.injector.get(EnvioDoAssinado);
    const abrir = vi.spyOn(envio, 'abrir');
    tela.fixture.componentRef.setInput('documento', { ...documento });
    await tela.estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documento);
    await tela.estabilizar();
    expect(abrir).toHaveBeenCalledTimes(0);
    const origem = { processoSeletivoId: 'processo-2', produtoId: 'produto-1' };
    tela.fixture.componentRef.setInput('origem', origem);
    await tela.estabilizar();
    tela.fixture.componentRef.setInput('origem', { ...origem, produtoId: 'produto-2' });
    await tela.estabilizar();
    tela.fixture.componentRef.setInput('documento', { ...documento, id: 'documento-2' });
    await tela.estabilizar();
    tela.fixture.componentRef.setInput('podeBaixar', false);
    await tela.estabilizar();
    tela.controller
      .expectOne((pedido) => pedido.url.endsWith('/documentos-do-resultado/documento-2'))
      .flush({ ...documento, id: 'documento-2', contaPodeAbrirArquivos: false });
    await tela.estabilizar();
    tela.fixture.componentRef.setInput('documento', {
      ...documento,
      id: 'documento-2',
      contaPodeAbrirArquivos: false,
    });
    await tela.estabilizar();
    tela.controller
      .expectOne((pedido) => pedido.url.endsWith('/documentos-do-resultado/documento-2'))
      .flush({ ...documento, id: 'documento-2', contaPodeAbrirArquivos: false });
    await tela.estabilizar();
    expect(abrir).toHaveBeenCalledTimes(3);
  });

  it('publicado, não tira o foco que foi a outro lugar antes do retorno', async () => {
    const pdf = { ...arquivo(1), assinado: null, assinadoConfirmado: null };
    await tela.abrir(documentoCom({ arquivos: [pdf] }));
    const outro = document.body.appendChild(document.createElement('button'));
    tela.host().querySelector<HTMLInputElement>('input[type="file"]')?.focus();
    // A fase `earlyRead` corre depois de desenhar e antes do retorno do componente.
    afterNextRender({ earlyRead: () => outro.focus() }, { injector: TestBed.inject(Injector) });

    tela.fixture.componentRef.setInput('publicado', true);
    await tela.estabilizar();

    expect(tela.host().querySelector('input[type="file"]')).toBeNull();
    expect(document.activeElement).toBe(outro);
    outro.remove();
  });

  it('abre o assinado confirmado pelo acesso da API', async () => {
    const pdf = {
      ...arquivo(1),
      assinado: null,
      assinadoConfirmado: { id: 'assinado-1', confirmadoEm: '' },
    };
    await tela.abrir(documentoCom({ arquivos: [pdf] }));
    await tela.clicar('Abrir assinado de anexo-i-parte-1.pdf');
    tela.controller
      .expectOne((req) => req.url.endsWith('/arquivos/arquivo-1/assinado/assinado-1/acesso'))
      .flush({ url: 'https://arquivos.exemplo/assinado.pdf', expiraEm: '2027-01-26T09:20:00Z' });
    await tela.estabilizar();
    expect(tela.baixados).toEqual(['https://arquivos.exemplo/assinado.pdf']);
  });

  it('mostra a recusa ao abrir o assinado', async () => {
    const pdf = {
      ...arquivo(1),
      assinado: null,
      assinadoConfirmado: { id: 'assinado-1', confirmadoEm: '' },
    };
    await tela.abrir(documentoCom({ arquivos: [pdf] }));
    await tela.clicar('Abrir assinado de anexo-i-parte-1.pdf');
    tela.controller
      .expectOne((req) => req.url.endsWith('/assinado/assinado-1/acesso'))
      .flush(
        { type: 'about:blank', title: 'Acesso recusado', status: 422, code: 'recusa', traceId: '' },
        {
          status: 422,
          statusText: 'recusa',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await tela.estabilizar();
    expect(tela.texto()).toContain('Acesso recusado');
  });

  it('avisa quando deixa de acompanhar e permite consultar de novo', async () => {
    const pdf = {
      ...arquivo(1),
      assinadoConfirmado: null,
      assinado: {
        id: 's',
        situacao: { codigo: StatusArquivoEnviadoCodigo.EM_VERIFICACAO, rotulo: 'Em verificação' },
        motivoDaRecusa: null,
        mensagem: null,
        criadoEm: '',
        confirmadoEm: null,
      },
    };
    const documento = documentoCom({ arquivos: [pdf] });
    await tela.abrir(documento);
    for (const espera of [5000, 10000, 15000]) {
      await tela.estabilizar(espera);
      tela.controller.expectOne(DO_DOCUMENTO).flush({}, { status: 500, statusText: 'Falha' });
      await tela.estabilizar();
    }
    expect(tela.texto()).toContain('A consulta da situação dos arquivos parou');
    await tela.clicar('Consultar de novo');
    tela.controller.expectOne(DO_DOCUMENTO).flush(documento);
    await tela.estabilizar();
    expect(tela.texto()).not.toContain('A consulta da situação dos arquivos parou');
  });
});
