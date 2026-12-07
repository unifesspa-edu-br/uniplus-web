import { signal } from '@angular/core';
import type { EstadoDaJanelaDeAceite } from '@uniplus/shared-ui/aceite';
import { AceitesPendentes, IR_A_PAGINA_INICIAL_PUBLICA } from '@uniplus/shared-auth/bootstrap';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app';
import { provideRouter } from '@angular/router';

const apresentando: EstadoDaJanelaDeAceite = {
  tipo: 'apresentando',
  versao: { id: '1', numero: 1, texto: 'Texto', resumo: 'Resumo', ato: 'Ato' },
  perfis: ['Gestor'],
  enviando: false,
};

describe('AppComponent', () => {
  const estado = signal<EstadoDaJanelaDeAceite>({ tipo: 'fechada' });
  beforeEach(async () => {
    estado.set({ tipo: 'fechada' });
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        { provide: AceitesPendentes, useValue: { estado } },
        { provide: IR_A_PAGINA_INICIAL_PUBLICA, useValue: vi.fn() },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('apresenta a janela enquanto há termo e a fecha depois', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('dialog[open]')).toBeNull();
    estado.set(apresentando);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('ui-janela-de-aceite dialog[open]')).not.toBeNull();
    estado.set({ tipo: 'fechada' });
    fixture.detectChanges();
    expect(host.querySelector('ui-janela-de-aceite dialog[open]')).toBeNull();
  });
});
