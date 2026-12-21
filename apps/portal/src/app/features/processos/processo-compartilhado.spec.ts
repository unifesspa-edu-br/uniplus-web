import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { PORTAL_BASE_PATH } from '@uniplus/shared-data/portal';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoCompartilhadoComponent } from './processo-compartilhado';

const scrollOriginal = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');

describe('processo compartilhado', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProcessoCompartilhadoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: PORTAL_BASE_PATH, useValue: '' },
      ],
    });
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
    if (scrollOriginal) Object.defineProperty(Element.prototype, 'scrollIntoView', scrollOriginal);
    else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  it('abre as publicações do processo consultado e permite fechá-las', async () => {
    const fixture = TestBed.createComponent(ProcessoCompartilhadoComponent);
    fixture.componentRef.setInput('identificador', 'processo-b');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('/api/portal/certames/processo-b').flush({
      identificador: 'processo-b',
      nome: 'Processo B',
      linhaDoTempo: [],
      aviso: null,
      documentoEditalUrl: null,
      numeroEdital: null,
      dataDoAto: null,
      situacao: 'encerradas',
    });
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h2')?.textContent).toContain('Processo B');
    const botao = host.querySelector<HTMLButtonElement>('.publicacoes-toggle') as HTMLButtonElement;
    expect(botao.getAttribute('aria-expanded')).toBe('true');
    botao.click();
    fixture.detectChanges();
    expect(botao.getAttribute('aria-expanded')).toBe('false');
  });

  it('mostra indisponibilidade para 404 e permite nova tentativa para outros erros', async () => {
    const anunciar = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');
    const campo = document.createElement('input');
    document.body.appendChild(campo);
    const fixture = TestBed.createComponent(ProcessoCompartilhadoComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('identificador', 'ausente');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne('/api/portal/certames/ausente')
      .flush({ status: 404, title: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Processo indisponível');
    fixture.componentRef.setInput('identificador', 'falha');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    http
      .expectOne('/api/portal/certames/falha')
      .flush({ status: 500, title: 'Erro' }, { status: 500, statusText: 'Error' });
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
    const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button');
    expect(botao).not.toBeNull();
    botao?.focus();
    botao?.click();
    campo.focus();
    await Promise.resolve();
    TestBed.tick();
    http
      .expectOne('/api/portal/certames/falha')
      .flush({ status: 404, title: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    TestBed.tick();
    expect(document.activeElement).toBe(campo);
    expect(anunciar).not.toHaveBeenCalledWith('Dados carregados.');
    fixture.destroy();
    campo.remove();
  });
  it('descarta a resposta anterior quando o identificador muda', async () => {
    const fixture = TestBed.createComponent(ProcessoCompartilhadoComponent);
    fixture.componentRef.setInput('identificador', 'antigo');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    const anterior = http.expectOne('/api/portal/certames/antigo');
    fixture.componentRef.setInput('identificador', 'novo');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    expect(anterior.cancelled).toBe(true);
    http.expectOne('/api/portal/certames/novo').flush({
      identificador: 'novo',
      nome: 'Processo novo',
      linhaDoTempo: [],
      aviso: null,
      documentoEditalUrl: null,
      numeroEdital: null,
      dataDoAto: null,
      situacao: 'encerradas',
    });
    await Promise.resolve();
    TestBed.tick();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Processo novo');
  });
  it('preserva o foco levado para fora do bloco e foca cada processo pedido depois', async () => {
    const campo = document.createElement('input');
    document.body.appendChild(campo);
    const fixture = TestBed.createComponent(ProcessoCompartilhadoComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('identificador', 'primeiro');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    campo.focus();
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne('/api/portal/certames/primeiro')
      .flush({ status: 404 }, { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
    expect(document.activeElement).toBe(campo);
    campo.blur();
    fixture.componentRef.setInput('identificador', 'segundo');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    http
      .expectOne('/api/portal/certames/segundo')
      .flush({ status: 404 }, { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
    expect(document.activeElement).toBe((fixture.nativeElement as HTMLElement).querySelector('h2'));
    (document.activeElement as HTMLElement).blur();
    fixture.componentRef.setInput('identificador', 'primeiro');
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    http
      .expectOne('/api/portal/certames/primeiro')
      .flush({ status: 404 }, { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
    expect(document.activeElement).toBe((fixture.nativeElement as HTMLElement).querySelector('h2'));
    fixture.destroy();
    campo.remove();
  });
  it('leva o foco ao voltar a um processo antes de o outro responder', async () => {
    const fixture = TestBed.createComponent(ProcessoCompartilhadoComponent);
    document.body.appendChild(fixture.nativeElement);
    const http = TestBed.inject(HttpTestingController);
    const pedir = async (identificador: string): Promise<void> => {
      fixture.componentRef.setInput('identificador', identificador);
      fixture.detectChanges();
      await Promise.resolve();
      TestBed.tick();
    };
    const responderIndisponivel = async (identificador: string): Promise<void> => {
      http
        .expectOne(`/api/portal/certames/${identificador}`)
        .flush({ status: 404 }, { status: 404, statusText: 'Not Found' });
      await Promise.resolve();
      TestBed.tick();
      fixture.detectChanges();
    };
    await pedir('primeiro');
    await responderIndisponivel('primeiro');
    (document.activeElement as HTMLElement).blur();
    await pedir('segundo');
    http.expectOne('/api/portal/certames/segundo');
    await pedir('primeiro');
    await responderIndisponivel('primeiro');
    expect(document.activeElement).toBe((fixture.nativeElement as HTMLElement).querySelector('h2'));
    fixture.destroy();
  });
});
