import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { onTestFinished, vi } from 'vitest';
import { ImportacaoDeDocumentoComponent } from './importacao-de-documento.component';
import * as leitura from './leitura-do-documento-escolhido';

function configurar(comNotificacao: boolean) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
      ...(comNotificacao ? [{ provide: NotificationService, useValue: { success: vi.fn() } }] : []),
    ],
  });
}

export function montar(comNotificacao = false) {
  const lerDocumento = vi.spyOn(leitura, 'lerDocumentoEscolhido');
  onTestFinished(() => lerDocumento.mockRestore());
  lerDocumento.mockResolvedValue({ ok: true, texto: '{}' });
  configurar(comNotificacao);
  const fixture = TestBed.createComponent(ImportacaoDeDocumentoComponent);
  if (comNotificacao) document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  return { fixture, http: TestBed.inject(HttpTestingController) };
}

type Tela = ReturnType<typeof montar>;

export async function concluirResposta(fixture: Tela['fixture']) {
  for (let passo = 0; passo < 20; passo++) await Promise.resolve();
  await fixture.whenStable();
  fixture.detectChanges();
}

export function escolher(fixture: Tela['fixture'], conteudo = '{}') {
  const entrada = fixture.nativeElement.querySelector('input') as HTMLInputElement;
  Object.defineProperty(entrada, 'files', {
    configurable: true,
    value: [new File([conteudo], 'arquivo.json')],
  });
  entrada.dispatchEvent(new Event('change'));
  fixture.detectChanges();
}
