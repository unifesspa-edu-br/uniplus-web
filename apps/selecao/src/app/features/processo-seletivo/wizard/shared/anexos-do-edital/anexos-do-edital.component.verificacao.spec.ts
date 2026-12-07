import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH, StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { documentoConfirmado } from '../anexo-edital/anexo-edital.testing';
import { aguardarVerificacao } from '../verificacao.testing';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';

const documento = documentoConfirmado('documento', 'a'.repeat(64), '2026-08-20T12:05:00Z');
const mensagem = 'Arquivo em verificação. Isso costuma levar poucos segundos.';
const rota = 'http://localhost:5000/api/selecao/processos-seletivos/processo/documentos-a-publicar';

describe('consulta da situação dos anexos do edital', () => {
  let store: ProcessoSeletivoStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        ProcessoSeletivoStore,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    http = TestBed.inject(HttpTestingController);
    store.processoSeletivoId.set('processo');
    TestBed.createComponent(AnexosDoEditalComponent).detectChanges();
  });
  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  function iniciar(): void {
    store.patchObjectSection('publicacao', {
      anexos: [
        {
          id: 'anexo',
          nomeArquivo: 'a.pdf',
          nome: 'a',
          progress: 100,
          fase: 'verificando',
          documentoAPublicarId: documento.id,
          mensagem,
        },
      ],
    });
  }

  function consulta() {
    return http.expectOne((pedido) => pedido.url === rota && pedido.method === 'GET');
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
  ])('mostra a situação %s recebida na consulta', async (codigo, mensagemDaApi) => {
    await aguardarVerificacao(iniciar);
    consulta().flush([
      { ...documento, status: { codigo, rotulo: codigo }, mensagem: mensagemDaApi },
    ]);
    await Promise.resolve();
    expect(store.draft().publicacao.anexos[0]).toMatchObject({
      fase: 'erro',
      mensagem: mensagemDaApi,
    });
  });

  it('mantém a verificação após falha e confirma na consulta seguinte', async () => {
    vi.useFakeTimers();
    iniciar();
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    consulta().flush(null, { status: 503, statusText: 'Indisponível' });
    await vi.advanceTimersByTimeAsync(0);
    expect(store.draft().publicacao.anexos[0]).toMatchObject({ fase: 'verificando', mensagem });
    await vi.advanceTimersByTimeAsync(2000);
    consulta().flush([documento]);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.draft().publicacao.anexos[0].fase).toBe('confirmado');
  });
});
