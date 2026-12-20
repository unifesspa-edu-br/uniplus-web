import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { aguardar, rascunho } from './apoio-da-tela-de-publicacao.testing';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { ImportacaoDoDocumentoCorrigidoComponent } from './importacao-do-documento-corrigido.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

function configurar() {
  const documento = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 };
  TestBed.configureTestingModule({
    providers: [
      DocumentoCorrigidoGuardado,
      provideRouter([]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          processoSeletivoId: signal('exemplo'),
          geracao: signal(0),
          salvando: signal(false),
          operacaoEmAndamento: signal(false),
          draft: signal({ identificacao: { uploads: [] }, publicacao: { anexos: [] } }),
        },
      },
      {
        provide: RascunhoAbertoService,
        useValue: {
          estado: signal({ tipo: 'aberto', documento, etag: '"7"' }),
          atualizando: signal(false),
          revisaoDivergente: signal(false),
          registrarRecusa: () => undefined,
        },
      },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: { aguardaConfirmacao: signal(false), envio: signal({ tipo: 'nao-enviada' }) },
      },
      { provide: NotificationService, useValue: {} },
    ],
  });
}

async function enviarERecusar(code: string) {
  configurar();
  const fixture = TestBed.createComponent(ImportacaoDoDocumentoCorrigidoComponent);
  const tela = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  const entrada = tela.querySelector<HTMLInputElement>('input[type=file]');
  const arquivo = new File(['{"nome":"exemplo"}'], 'documento.json');
  Object.defineProperty(entrada, 'files', { value: [arquivo] });
  entrada?.dispatchEvent(new Event('change'));
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(tela.textContent).toContain('Enviando o documento corrigido');
  });
  TestBed.inject(HttpTestingController)
    .expectOne(rascunho)
    .flush(
      { status: 409, code, title: 'Título da API', type: 'about:blank', traceId: '' },
      {
        status: 409,
        statusText: 'Conflict',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
  await aguardar();
  fixture.detectChanges();
  return tela;
}

describe('Importar documento corrigido em processo que já virou processo', () => {
  it.each(['ja_publicado', 'ja_cadastrado'])(
    'mostra a mensagem e o link na recusa %s',
    async (caso) => {
      const tela = await enviarERecusar(`uniplus.selecao.rascunho_de_processo_seletivo.${caso}`);
      expect(tela.textContent).toContain('Título da API');
      const link = tela.querySelector('a[href="/processo-seletivo/exemplo"]');
      expect(link?.textContent).toContain('Ver processo seletivo');
    },
  );
});
