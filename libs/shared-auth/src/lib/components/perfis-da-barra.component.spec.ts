import { AceitesPendentes } from '../services/aceites-pendentes.service';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PerfisDeAcessoService, type EstadoDosPerfis } from '@uniplus/shared-auth/bootstrap';
import { PerfisDaBarraComponent } from './perfis-da-barra.component';

describe('PerfisDaBarraComponent', () => {
  const estado = signal<EstadoDosPerfis>('carregada');
  const rotulos = signal<readonly string[]>([]);
  const perfis = signal<readonly { aguardaAceiteDoTermo: boolean }[]>([]);

  beforeEach(async () => {
    estado.set('carregada');
    rotulos.set([]);
    perfis.set([]);
    await TestBed.configureTestingModule({
      imports: [PerfisDaBarraComponent],
      providers: [
        { provide: PerfisDeAcessoService, useValue: { estado, rotulos, perfis } },
        { provide: AceitesPendentes, useValue: { reabrir: vi.fn() } },
      ],
    }).compileComponents();
  });

  function texto(): HTMLElement {
    const fixture = TestBed.createComponent(PerfisDaBarraComponent);
    fixture.componentRef.setInput('username', 'leandro.viana');
    fixture.detectChanges();
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-testid="sidebar-user-perfil"]',
    );
    if (el === null) throw new Error('perfil da barra lateral não renderizado');
    return el;
  }

  it('mostra o primeiro perfil e +N, com os demais só para o leitor de tela', () => {
    rotulos.set([
      'Consulta institucional — Instituição',
      'Gestor de processo seletivo — CEPS',
      'Avaliador — PROEG',
    ]);
    const el = texto();

    expect(el.textContent).toContain('Consulta institucional — Instituição');
    expect(el.querySelector('[aria-hidden="true"]')?.textContent).toBe('+2');
    const oculto = el.querySelector('.sr-only')?.textContent;
    expect(oculto).toContain('Gestor de processo seletivo — CEPS');
    expect(oculto).toContain('Avaliador — PROEG');
  });

  it('identifica o grupo pelo perfil completo e mantém os avisos de aceite', () => {
    const longo = 'Perfil fictício de acessibilidade da lista de inscrições — CEPS';
    rotulos.set([longo, 'Outro perfil — Unidade']);
    perfis.set([{ aguardaAceiteDoTermo: true }, { aguardaAceiteDoTermo: false }]);
    const el = texto();
    const primeiro = el.querySelector<HTMLElement>('.perfis__primeiro');
    if (!primeiro) throw new Error('Primeiro perfil não encontrado');
    expect(primeiro.textContent).toBe(longo);
    expect(el.getAttribute('aria-labelledby')).toBe(primeiro?.id);
    expect(el.textContent).toContain('aguardando aceite do termo');
    expect(el.textContent).toContain('e mais: Outro perfil — Unidade');
    expect(el.querySelector('[aria-hidden="true"]')?.textContent).toBe('+1');
    expect(getComputedStyle(el).whiteSpace).not.toBe('nowrap');
    expect(getComputedStyle(primeiro).textOverflow).not.toBe('ellipsis');
  });

  it('identifica cada perfil adicional pendente para leitor de tela', () => {
    rotulos.set(['Primeiro', 'Segundo', 'Terceiro', 'Quarto']);
    perfis.set([
      { aguardaAceiteDoTermo: false },
      { aguardaAceiteDoTermo: true },
      { aguardaAceiteDoTermo: false },
      { aguardaAceiteDoTermo: true },
    ]);
    const el = texto();
    expect(el.querySelector('.sr-only')?.textContent).toContain(
      'Segundo, aguardando aceite do termo, Terceiro, Quarto, aguardando aceite do termo',
    );
    expect(el.querySelector('[aria-hidden="true"]')?.textContent).toBe('+3');
  });

  it('mostra só o perfil, sem +N, quando é um único', () => {
    rotulos.set(['Gestor de processo seletivo — CEPS']);
    const el = texto();

    expect(el.textContent?.trim()).toBe('Gestor de processo seletivo — CEPS');
    expect(el.querySelector('.sr-only')).toBeNull();
  });

  it.each<[string, EstadoDosPerfis, readonly string[]]>([
    ['sem perfil', 'carregada', []],
    ['durante a carga', 'carregando', ['Gestor — CEPS']],
    ['em caso de falha', 'indisponivel', []],
  ])('mostra o @usuário %s', (_caso, situacao, lista) => {
    estado.set(situacao);
    rotulos.set(lista);

    expect(texto().textContent?.trim()).toBe('@leandro.viana');
  });
});
