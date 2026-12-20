import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { aguardar, rascunho } from './apoio-da-tela-de-publicacao.testing';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { ImportacaoDoDocumentoCorrigidoComponent } from './importacao-do-documento-corrigido.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { recusarPorEspera } from './recusa-de-espera.testing';

const operacao = signal(false);
const divergente = signal(false);
const aviso = 'importacao-corrigida-outra-acao';
const descricao = 'descricao-da-importacao-corrigida';

function configurar() {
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
          operacaoEmAndamento: operacao,
          draft: signal({ identificacao: { uploads: [] }, publicacao: { anexos: [] } }),
        },
      },
      {
        provide: RascunhoAbertoService,
        useValue: {
          estado: signal({ tipo: 'aberto', documento: {}, etag: '"7"' }),
          atualizando: signal(false),
          revisaoDivergente: divergente,
          registrarRecusa: vi.fn(),
        },
      },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: { aguardaConfirmacao: signal(false), envio: signal({ tipo: 'nao-enviada' }) },
      },
      { provide: NotificationService, useValue: { success: vi.fn() } },
    ],
  });
}

function montar() {
  const tela = TestBed.createComponent(ImportacaoDoDocumentoCorrigidoComponent);
  tela.detectChanges();
  return tela;
}
type Tela = ReturnType<typeof montar>;

function botao(tela: Tela, rotulo: string): HTMLButtonElement {
  const botoes = [...(tela.nativeElement as HTMLElement).querySelectorAll('button')];
  const encontrado = botoes.find((item) => item.textContent?.includes(rotulo));
  if (!encontrado) throw new Error(`Botão ausente: ${rotulo}`);
  return encontrado;
}

function conferirDescricao(tela: Tela, rotulo: string, fixa: boolean) {
  const elemento = tela.nativeElement as HTMLElement;
  const alvo = botao(tela, rotulo);
  expect(elemento.querySelector(`#${aviso}`)?.textContent).toBe(
    'Aguarde a ação em andamento terminar.',
  );
  expect(alvo.getAttribute('aria-describedby')).toBe(fixa ? `${descricao} ${aviso}` : aviso);
  expect(alvo.getAttribute('aria-disabled')).toBe('true');
  alvo.click();
  operacao.set(false);
  divergente.set(false);
  tela.detectChanges();
  expect(elemento.querySelector(`#${aviso}`)).toBeNull();
  expect(alvo.getAttribute('aria-describedby')).toBe(fixa ? descricao : null);
}

beforeEach(() => {
  operacao.set(false);
  configurar();
});

it('explica o bloqueio da escolha do documento', () => {
  operacao.set(true);
  const tela = montar();
  const entrada = (tela.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
  const abrir = vi.spyOn(entrada, 'click');
  conferirDescricao(tela, 'Importar documento corrigido', true);
  expect(abrir).not.toHaveBeenCalled();
  TestBed.inject(HttpTestingController).expectNone(rascunho);
});

it('explica a revisão divergente e retira o aviso após a recarga', () => {
  divergente.set(true);
  const tela = montar();
  const elemento = tela.nativeElement as HTMLElement;
  const alvo = botao(tela, 'Importar documento corrigido');
  expect(elemento.querySelector(`#${aviso}`)?.textContent).toBe(
    'O processo importado mudou: use «Recarregar o processo importado».',
  );
  expect(alvo.getAttribute('aria-describedby')).toBe(`${descricao} ${aviso}`);
  expect(alvo.getAttribute('aria-disabled')).toBe('true');
  divergente.set(false);
  tela.detectChanges();
  expect(elemento.querySelector(`#${aviso}`)).toBeNull();
  expect(alvo.getAttribute('aria-describedby')).toBe(descricao);
});

it.each(['Enviar o arquivo guardado', 'Descartar o arquivo'])(
  'explica o bloqueio de %s',
  (rotulo) => {
    const guardado = TestBed.inject(DocumentoCorrigidoGuardado);
    guardado.guardar('{}');
    operacao.set(true);
    const tela = montar();
    conferirDescricao(tela, rotulo, false);
    expect(guardado.texto()).toBe('{}');
    TestBed.inject(HttpTestingController).expectNone(rascunho);
  },
);

it('explica o bloqueio de repetir após recusa 503', async () => {
  const tela = montar();
  const entrada = (tela.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
  Object.defineProperty(entrada, 'files', { value: [new File(['{}'], 'documento.json')] });
  entrada.dispatchEvent(new Event('change'));
  const http = TestBed.inject(HttpTestingController);
  await vi.waitFor(() => expect(TestBed.inject(DocumentoCorrigidoGuardado).texto()).toBe('{}'));
  recusarPorEspera(http.expectOne(rascunho));
  await aguardar();
  operacao.set(true);
  tela.detectChanges();
  conferirDescricao(tela, 'Repetir o envio', false);
  http.expectNone(rascunho);
});
