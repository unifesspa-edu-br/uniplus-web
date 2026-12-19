import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ModalidadesListaComponent } from './modalidades-lista.component';

describe('ModalidadesListaComponent', () => {
  let fixture: ComponentFixture<ModalidadesListaComponent>;
  let raiz: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ModalidadesListaComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(ModalidadesListaComponent);
    raiz = fixture.nativeElement as HTMLElement;
  });

  function montar(total: number, temFiltro: boolean): void {
    const entradas: Record<string, unknown> = {
      total,
      loading: false,
      errorMessage: null,
      temFiltroAtivo: temFiltro,
    };
    for (const [nome, valor] of Object.entries(entradas))
      fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();
  }

  const botao = (texto: string): HTMLButtonElement | undefined =>
    [...raiz.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes(texto),
    );

  it('ao terminar a leitura, anuncia em região viva quantas modalidades há', () => {
    montar(2, false);
    expect(raiz.querySelector('[role="status"]')?.textContent).toBe('2 modalidades nesta página.');
    expect(raiz.querySelector('section')?.hasAttribute('aria-busy')).toBe(false);
  });

  it('com busca ou filtro, anuncia as modalidades encontradas', () => {
    montar(1, true);
    expect(raiz.querySelector('[role="status"]')?.textContent).toBe('1 modalidade encontrada.');
  });

  it('sem total, não mostra a contagem nem o estado vazio', () => {
    montar(0, true);
    fixture.componentRef.setInput('total', null);
    fixture.detectChanges();
    expect(raiz.querySelector('.list-count')).toBeNull();
    expect(raiz.querySelector('ui-empty-state')).toBeNull();
  });

  it('enquanto carrega, marca ocupado e não anuncia a contagem', () => {
    montar(2, false);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(raiz.querySelector('section')?.getAttribute('aria-busy')).toBe('true');
    expect(raiz.querySelector('[role="status"]')?.textContent).toBe('');
  });

  it('o acionador de limpar responde', () => {
    montar(0, true);
    const pedidos: string[] = [];
    fixture.componentInstance.limpar.subscribe(() => pedidos.push('limpar'));
    botao('Limpar filtros')?.click();
    expect(pedidos).toEqual(['limpar']);
  });

  it('não oferece criação quando há modalidades', () => {
    montar(2, false);
    expect(raiz.querySelector('a')).toBeNull();
  });

  it('não oferece criação no estado vazio', () => {
    montar(0, false);
    expect(raiz.querySelector('a')).toBeNull();
    expect(raiz.textContent).not.toContain('Cadastre');
  });
});
