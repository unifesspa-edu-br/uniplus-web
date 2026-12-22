import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { mensagensDePublicacao } from '../../passos/revisao/comando-de-publicacao';
import { ConferenciaDaPublicacao } from '../../passos/revisao/servicos/conferencia-da-publicacao.service';
import { ProntidaoDaPublicacao } from '../../passos/revisao/prontidao-da-publicacao.service';
import { CatalogoDeFases } from '../../passos/cronograma/catalogos/catalogo-de-fases.service';
import { RecusasDaPublicacao } from '../recusas/recusas-da-publicacao.service';
import { EnvioDoEdital } from '../envio-do-edital.service';
import { GravacaoDoProcesso } from '../gravacao/gravacao-do-processo';
import { AnexoEditalComponent } from './anexo-edital.component';
import { BASE, DOCUMENTO_ID, PROCESSO_ID, documentoConfirmado } from './anexo-edital.testing';
import { documentoEmVerificacao } from '../verificacao.testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { AlteracoesDaListaDeAnexos } from '../anexos-do-edital/alteracoes-da-lista-de-anexos.service';
import { ListaDeAnexosDoRascunho } from '../anexos-do-edital/lista-de-anexos-do-rascunho.service';

const documento = documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z');
const item = {
  id: 'arquivo',
  name: 'edital.pdf',
  extension: 'pdf' as const,
  progress: 100,
  fase: 'verificando' as const,
  mensagem: 'Arquivo em verificação.',
  documentoAPublicarId: DOCUMENTO_ID,
};

describe('acompanhamento do edital na tela', () => {
  let store: ProcessoSeletivoStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AnexoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        ProcessoSeletivoStore,
        ConferenciaDaPublicacao,
        { provide: ListaDeAnexosDoRascunho, useValue: {} },
        { provide: AlteracoesDaListaDeAnexos, useValue: {} },
        { provide: PermissoesService, useValue: { tem: () => false } },
        { provide: ProntidaoDaPublicacao, useValue: { estrutural: () => [] } },
        { provide: CatalogoDeFases, useValue: {} },
        { provide: RecusasDaPublicacao, useValue: {} },
        EnvioDoEdital,
        GravacaoDoProcesso,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    http = TestBed.inject(HttpTestingController);
    store.processoSeletivoId.set(PROCESSO_ID);
    store.projetarSecao('identificacao', { uploads: [item] });
    vi.useFakeTimers();
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  function abrir() {
    const fixture = TestBed.createComponent(AnexoEditalComponent);
    fixture.detectChanges();
    TestBed.tick();
    return fixture;
  }

  async function consultar(espera: number) {
    await vi.advanceTimersByTimeAsync(espera);
    return http.expectOne(
      (pedido) => pedido.method === 'GET' && pedido.url.endsWith('/documentos-a-publicar'),
    );
  }

  async function responderVerificacao(espera: number): Promise<void> {
    (await consultar(espera)).flush([documentoEmVerificacao(documento)]);
    await vi.advanceTimersByTimeAsync(0);
  }

  it('mantém a publicação impedida durante verificação demorada', async () => {
    abrir();
    for (const espera of [1000, 2000, 4000, 8000, 10000, 10000]) await responderVerificacao(espera);
    expect(store.draft().identificacao.uploads[0].fase).toBe('verificando');
    const documentoId = TestBed.inject(ConferenciaDaPublicacao).documentoAPublicarId();
    expect(documentoId).toBeNull();
    expect(mensagensDePublicacao(store.draft(), documentoId)).toContain(
      'Escolha o documento do edital confirmado que será publicado.',
    );
  });

  it('para a consulta ao sair e recomeça ao voltar', async () => {
    const primeira = abrir();
    primeira.destroy();
    await vi.advanceTimersByTimeAsync(20000);
    http.expectNone(
      (pedido) => pedido.method === 'GET' && pedido.url.endsWith('/documentos-a-publicar'),
    );
    abrir();
    (await consultar(1000)).flush([documento]);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.draft().identificacao.uploads[0].fase).toBe('confirmado');
  });

  it('ignora a resposta atrasada após trocar de processo', async () => {
    abrir();
    const consulta = await consultar(1000);
    store.processoSeletivoId.set('outro-processo');
    store.projetarSecao('identificacao', {
      uploads: [{ ...item, id: 'outro', documentoAPublicarId: 'outro' }],
    });
    consulta.flush([documento]);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.draft().identificacao.uploads[0]).toMatchObject({
      id: 'outro',
      fase: 'verificando',
    });
  });

  it('repete a consulta após falha sem apresentar mensagem de erro', async () => {
    const fixture = abrir();
    (await consultar(1000)).flush(null, { status: 503, statusText: 'Indisponível' });
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Indisponível');
    (await consultar(2000)).flush([documento]);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.draft().identificacao.uploads[0].fase).toBe('confirmado');
  });
});
