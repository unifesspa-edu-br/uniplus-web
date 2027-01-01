import { signal } from '@angular/core';
import type { EstadoDaJanelaDeAceite } from '@uniplus/shared-ui/aceite';
import { AceitesPendentes, IR_A_PAGINA_INICIAL_PUBLICA } from '@uniplus/shared-auth/bootstrap';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppComponent } from './app';

const apresentando: EstadoDaJanelaDeAceite = {
  tipo: 'apresentando',
  versao: { id: '1', numero: 1, texto: 'Texto', resumo: 'Resumo', ato: 'Ato' },
  perfis: ['Gestor'],
  enviando: false,
};

const ROTAS = [
  {
    path: 'indisponivel',
    loadComponent: () =>
      Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
  },
];

describe('AppComponent', () => {
  const estado = signal<EstadoDaJanelaDeAceite>({ tipo: 'fechada' });
  beforeEach(async () => {
    estado.set({ tipo: 'fechada' });
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter(ROTAS),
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
  it('mostra o aviso de tela não baixada quando os outros diálogos fecham', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    estado.set(apresentando);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.querySelector('ui-janela-de-aceite dialog[open]')).not.toBeNull();

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/indisponivel?passo=2').catch(() => false);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.querySelector('ui-aviso-de-tela-nao-baixada dialog[open]')).toBeNull();

    estado.set({ tipo: 'fechada' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.querySelector('ui-aviso-de-tela-nao-baixada dialog[open]')).not.toBeNull();
  });
});
