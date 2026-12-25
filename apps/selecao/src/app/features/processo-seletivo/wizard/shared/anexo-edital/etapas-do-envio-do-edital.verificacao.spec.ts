import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH, StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
import { aguardarVerificacao } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { EnvioDoEdital } from '../envio-do-edital.service';
import { GravacaoDoProcesso } from '../gravacao/gravacao-do-processo';
import {
  BASE,
  DOCUMENTO_ID,
  PROCESSO_ID,
  ROTA_DOCUMENTOS,
  URL_ASSINADA,
  iniciacao,
  documentoConfirmado,
  pdf,
  tick,
} from './anexo-edital.testing';
import { EtapasDoEnvioDoEdital } from './etapas-do-envio-do-edital';

const provedores = [
  ProcessoSeletivoStore,
  EnvioDoEdital,
  GravacaoDoProcesso,
  EtapasDoEnvioDoEdital,
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  { provide: SELECAO_BASE_PATH, useValue: BASE },
];
const documentoEmVerificacao = {
  ...documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
  status: { codigo: StatusArquivoEnviadoCodigo.EM_VERIFICACAO, rotulo: 'Em verificação' },
  mensagem: 'Arquivo em verificação.',
};

describe('verificação do envio do edital', () => {
  let etapas: EtapasDoEnvioDoEdital;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provedores });
    etapas = TestBed.inject(EtapasDoEnvioDoEdital);
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(ProcessoSeletivoStore).processoSeletivoId.set(PROCESSO_ID);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  function verificarEdital(): void {
    TestBed.inject(ProcessoSeletivoStore).patchObjectSection('identificacao', {
      uploads: [
        {
          id: 'edital',
          name: 'edital.pdf',
          extension: 'pdf',
          progress: 100,
          fase: 'verificando',
          documentoAPublicarId: DOCUMENTO_ID,
          mensagem: 'Arquivo em verificação. Isso costuma levar poucos segundos.',
        },
      ],
    });
  }

  function consulta() {
    return http.expectOne((pedido) => pedido.url === ROTA_DOCUMENTOS && pedido.method === 'GET');
  }

  it.each([
    [
      StatusArquivoEnviadoCodigo.RECUSADO,
      'Este PDF está protegido por senha. Envie o arquivo sem senha.',
    ],
    [
      StatusArquivoEnviadoCodigo.REENVIO_NECESSARIO,
      'Não recebemos este arquivo. Envie-o novamente.',
    ],
  ])('apresenta a situação %s da consulta', async (codigo, mensagem) => {
    await aguardarVerificacao(verificarEdital);
    consulta().flush([
      {
        ...documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
        status: { codigo, rotulo: codigo },
        mensagem,
      },
    ]);
    await Promise.resolve();
    expect(etapas.anexo()).toMatchObject({ fase: 'erro', mensagem });
  });

  it('mantém a verificação após falha e confirma na consulta seguinte', async () => {
    vi.useFakeTimers();
    verificarEdital();
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    consulta().flush(null, { status: 503, statusText: 'Indisponível' });
    await vi.advanceTimersByTimeAsync(0);
    expect(etapas.anexo()?.fase).toBe('verificando');
    await vi.advanceTimersByTimeAsync(2000);
    consulta().flush([documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z')]);
    await vi.advanceTimersByTimeAsync(0);
    expect(etapas.anexo()?.fase).toBe('confirmado');
  });

  async function iniciar(): Promise<void> {
    void etapas.anexar(pdf());
    await tick();
    http.expectOne(ROTA_DOCUMENTOS).flush(iniciacao());
    await tick();
  }

  async function falharConfirmacao() {
    http.expectOne(URL_ASSINADA).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
    await tick();
    const primeira = http.expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_ID}/confirmacao`);
    expect(primeira.request.body).toEqual({ etag: 'etag-do-arquivo' });
    primeira.error(new ProgressEvent('error'));
    await tick();
    return primeira.request;
  }

  it('não confirma quando o armazenamento não devolve ETag', async () => {
    await iniciar();
    http.expectOne(URL_ASSINADA).flush(null);
    await tick();
    http.expectNone(`${ROTA_DOCUMENTOS}/${DOCUMENTO_ID}/confirmacao`);
    expect(etapas.anexo()?.fase).toBe('erro');
    expect(etapas.anexo()?.etag).toBeUndefined();
  });

  it('apresenta a mensagem de verificação e bloqueia a troca do edital', async () => {
    await iniciar();
    http.expectOne(URL_ASSINADA).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
    await tick();
    http.expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_ID}/confirmacao`).flush(documentoEmVerificacao);
    await tick();
    expect(etapas.anexo()?.fase).toBe('verificando');
    expect(etapas.anexo()?.mensagem).toBe('Arquivo em verificação.');
    expect(etapas.anexoBloqueado()).toBe(true);
  });

  it('repete a confirmação com o mesmo corpo e a mesma chave após falha', async () => {
    await iniciar();
    const primeira = await falharConfirmacao();
    void etapas.retomar();
    await tick();
    const repetida = http.expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_ID}/confirmacao`);
    expect(repetida.request.body).toEqual(primeira.body);
    expect(repetida.request.headers.get('Idempotency-Key')).toBe(
      primeira.headers.get('Idempotency-Key'),
    );
    repetida.error(new ProgressEvent('error'));
    await tick();
  });
});
