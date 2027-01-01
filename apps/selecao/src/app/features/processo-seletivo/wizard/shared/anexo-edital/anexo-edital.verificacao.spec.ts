import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { TestBed } from '@angular/core/testing';
import { SELECAO_BASE_PATH, StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { EnvioDoEdital } from '../envio-do-edital.service';
import { GravacaoDoProcesso } from '../gravacao/gravacao-do-processo';
import { DOCUMENTO_ID, PROCESSO_ID, documentoConfirmado } from './anexo-edital.testing';
import { AnexoEditalComponent } from './anexo-edital.component';

async function configurarTeste() {
  await TestBed.configureTestingModule({
    imports: [AnexoEditalComponent],
    providers: [
      LeituraDoAtoPublicado,
      ProcessoSeletivoStore,
      EnvioDoEdital,
      GravacaoDoProcesso,
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
    ],
  }).compileComponents();
  vi.useFakeTimers();
}

const itemEmVerificacao = {
  id: 'arquivo',
  name: 'edital.pdf',
  extension: 'pdf' as const,
  progress: 100,
  fase: 'verificando' as const,
  mensagem: 'Verificação da API.',
  documentoAPublicarId: DOCUMENTO_ID,
};

function prepararItemEmVerificacao() {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set(PROCESSO_ID);
  store.projetarSecao('identificacao', { uploads: [itemEmVerificacao] });
}

const documentoRecusado = {
  ...documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
  status: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
  mensagem: 'Recusa da API.',
};

async function responderConsultaComRecusa() {
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(1000);
  const http = TestBed.inject(HttpTestingController);
  const consulta = http.expectOne(
    (pedido) => pedido.method === 'GET' && pedido.url.endsWith('/documentos-a-publicar'),
  );
  consulta.flush([documentoRecusado]);
  await vi.advanceTimersByTimeAsync(0);
  vi.useRealTimers();
}

function verificarRecusa(
  lista: HTMLElement,
  linha: HTMLLIElement | null,
  botao: HTMLButtonElement,
) {
  expect(document.activeElement).toBe(botao);
  expect(lista.querySelector('li')).toBe(linha);
  expect(lista.querySelector('[role=alert]')?.textContent).toContain('Recusa da API.');
  expect(lista.textContent).not.toContain('Tentar novamente');
}

function acrescentarBotaoAPagina() {
  const botao = document.createElement('button');
  document.body.appendChild(botao);
  return botao;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('anúncio da situação do edital', () => {
  it('mantém o foco e o item ao apresentar a mensagem e a recusa da API', async () => {
    await configurarTeste();
    const fixture = TestBed.createComponent(AnexoEditalComponent);
    const botao = acrescentarBotaoAPagina();
    prepararItemEmVerificacao();
    fixture.detectChanges();
    botao.focus();
    const lista = fixture.nativeElement as HTMLElement;
    const linha = lista.querySelector('li');
    expect(lista.querySelector('[role=status]')?.textContent).toContain('Verificação da API.');
    await responderConsultaComRecusa();
    fixture.detectChanges();
    verificarRecusa(lista, linha, botao);
    botao.remove();
  });
});
