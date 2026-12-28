import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ArquivosNaTela,
  arquivo,
  documentoCom,
  DO_DOCUMENTO,
} from './arquivos-para-assinar.testing';

describe('Confirmação do assinado na tela', () => {
  let tela: ArquivosNaTela;
  const pdf = { ...arquivo(1), assinado: null, assinadoConfirmado: null };
  const documento = documentoCom({ arquivos: [pdf] });
  const endereco = `${DO_DOCUMENTO}/arquivos/arquivo-1/assinado`;

  beforeEach(() => {
    vi.useFakeTimers();
    tela = new ArquivosNaTela();
    vi.spyOn(TestBed.inject(SignedUploadClient), 'enviar').mockReturnValue(
      of(new HttpResponse({ headers: new HttpHeaders({ ETag: '"etag"' }) })),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    tela.controller.verify();
  });

  async function confirmarSemResposta(): Promise<string | null> {
    await tela.abrir(documento);
    const campo = tela.host().querySelector('input[type="file"]') as HTMLInputElement;
    const escolhido = new File(['pdf'], 'assinado.pdf', { type: 'application/pdf' });
    Object.defineProperty(campo, 'files', { value: { item: () => escolhido } });
    campo.dispatchEvent(new Event('change'));
    await tela.estabilizar();
    await tela.clicar('Enviar assinado de anexo-i-parte-1.pdf');
    tela.controller.expectOne(endereco).flush({
      id: 'assinado-1',
      urlUpload: 'https://arquivos.exemplo/a',
      contentTypeExigido: 'application/pdf',
      expiraEm: '2099-01-01',
    });
    await tela.estabilizar();
    const pedido = tela.controller.expectOne(`${endereco}/assinado-1/confirmacao`);
    const chave = pedido.request.headers.get('Idempotency-Key');
    pedido.flush({}, { status: 503, statusText: 'Indisponível' });
    await tela.estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documento);
    await tela.estabilizar();
    return chave;
  }

  it('repete com a mesma chave quando a releitura devolve o acesso', async () => {
    const chave = await confirmarSemResposta();
    expect(chave).toBeTruthy();
    tela.fixture.componentRef.setInput('documento', {
      ...documento,
      contaPodeAbrirArquivos: false,
    });
    await tela.estabilizar();
    expect(tela.botao('Repetir confirmação de anexo-i-parte-1.pdf')).toBeUndefined();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documento);
    await tela.estabilizar();
    await tela.clicar('Repetir confirmação de anexo-i-parte-1.pdf');
    const repetido = tela.controller.expectOne(`${endereco}/assinado-1/confirmacao`);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(chave);
    repetido.flush({}, { status: 503, statusText: 'Indisponível' });
    await tela.estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documento);
    await tela.estabilizar();
  });

  it('descarta a confirmação quando a releitura nega o acesso', async () => {
    await confirmarSemResposta();
    tela.fixture.componentRef.setInput('documento', {
      ...documento,
      contaPodeAbrirArquivos: false,
    });
    await tela.estabilizar();
    expect(tela.botao('Repetir confirmação de anexo-i-parte-1.pdf')).toBeUndefined();
    tela.controller.expectOne(DO_DOCUMENTO).flush({ ...documento, contaPodeAbrirArquivos: false });
    await tela.estabilizar();
    tela.fixture.componentRef.setInput('documento', { ...documento });
    await tela.estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documento);
    await tela.estabilizar();
    expect(tela.botao('Repetir confirmação de anexo-i-parte-1.pdf')).toBeUndefined();
    expect(tela.botao('Enviar assinado de anexo-i-parte-1.pdf')).toBeDefined();
  });
});
