import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmptyStateComponent } from './empty-state';

@Component({
  imports: [EmptyStateComponent],
  template: `
    <button>Manter foco</button>
    <dialog open>
      @if (estado() === 'aviso') {
        <ui-empty-state [heading]="titulo()" [description]="descricao()" />
      } @else if (estado() === 'verificando') {
        <p role="status">Verificando…</p>
      } @else {
        <p>Conteúdo carregado</p>
      }
    </dialog>
  `,
})
class Hospedeiro {
  readonly estado = signal('conteudo');
  readonly titulo = signal('Acesso negado');
  readonly descricao = signal('Sem permissão');
}

describe('EmptyStateComponent', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Hospedeiro>>;
  let raiz: HTMLElement;
  let entradas: string[];
  let observador: MutationObserver;
  const regiao = (): HTMLElement => raiz.querySelector('[role="status"]') as HTMLElement;
  const mostrar = (estado: string): void => {
    fixture.componentInstance.estado.set(estado);
    fixture.detectChanges();
  };
  const aguardarAnuncio = async (): Promise<void> => {
    await passarOTempo(6000);
  };

  beforeEach(() => {
    ligarRelogioControlado();
    fixture = TestBed.createComponent(Hospedeiro);
    raiz = fixture.nativeElement as HTMLElement;
    document.body.append(raiz);
    entradas = [];
    observador = new MutationObserver((mutacoes) => {
      for (const mutacao of mutacoes) {
        const elemento =
          mutacao.target instanceof Element ? mutacao.target : mutacao.target.parentElement;
        const viva = elemento?.closest('[role="status"]');
        const texto = viva?.textContent?.trim();
        if (texto) entradas.push(texto);
      }
    });
    observador.observe(raiz, { childList: true, characterData: true, subtree: true });
    fixture.detectChanges();
  });

  afterEach(() => {
    observador.disconnect();
    fixture.destroy();
    raiz.remove();
    vi.useRealTimers();
  });

  it('nasce vazia e recebe o texto após 100 ms', async () => {
    mostrar('aviso');
    expect(regiao().textContent).toBe('');
    await passarOTempo(99);
    expect(regiao().textContent).toBe('');
    await passarOTempo(1);
    expect(regiao().textContent).toBe('Acesso negado. Sem permissão');
  });

  it('tem uma única região viva e o aviso visível é estático', () => {
    mostrar('aviso');
    const visivel = raiz.querySelector('.empty-state');
    expect(raiz.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(visivel?.hasAttribute('role')).toBe(false);
    expect(visivel?.hasAttribute('aria-live')).toBe(false);
    expect(regiao().getAttribute('aria-atomic')).toBe('true');
  });

  it('anuncia uma vez a troca tardia do conteúdo', async () => {
    mostrar('aviso');
    await aguardarAnuncio();
    expect(entradas).toEqual(['Acesso negado. Sem permissão']);
  });

  it.each(['Lista vazia', 'Erro de leitura'])('anuncia uma vez o aviso %s', async (titulo) => {
    fixture.componentInstance.titulo.set(titulo);
    mostrar('aviso');
    await aguardarAnuncio();
    expect(entradas).toEqual([`${titulo}. Sem permissão`]);
  });

  it('anuncia uma vez depois da verificação inicial', async () => {
    mostrar('verificando');
    await passarOTempo(0);
    mostrar('aviso');
    await aguardarAnuncio();
    expect(entradas).toEqual(['Acesso negado. Sem permissão']);
  });

  it('esvazia a região depois de cinco segundos', async () => {
    mostrar('aviso');
    await passarOTempo(100);
    expect(regiao().textContent).toBe('Acesso negado. Sem permissão');
    await passarOTempo(4999);
    expect(regiao().textContent).toBe('Acesso negado. Sem permissão');
    await passarOTempo(1);
    expect(regiao().textContent).toBe('');
  });

  it('anuncia novamente ao recriar o aviso com o mesmo texto', async () => {
    mostrar('aviso');
    await aguardarAnuncio();
    mostrar('conteudo');
    mostrar('aviso');
    await aguardarAnuncio();
    expect(entradas).toEqual(['Acesso negado. Sem permissão', 'Acesso negado. Sem permissão']);
  });

  it('não repete texto igual e anuncia uma vez o texto novo', async () => {
    mostrar('aviso');
    await aguardarAnuncio();
    fixture.componentInstance.titulo.set('Acesso negado');
    await aguardarAnuncio();
    expect(entradas).toHaveLength(1);
    fixture.componentInstance.titulo.set('Lista vazia');
    await aguardarAnuncio();
    expect(entradas).toEqual(['Acesso negado. Sem permissão', 'Lista vazia. Sem permissão']);
  });

  it('anuncia somente o título quando não há descrição', async () => {
    fixture.componentInstance.descricao.set('');
    mostrar('aviso');
    await aguardarAnuncio();
    expect(entradas).toEqual(['Acesso negado']);
  });

  it('mantém o foco e a região dentro do diálogo', async () => {
    const botao = raiz.querySelector('button') as HTMLButtonElement;
    botao.focus();
    mostrar('aviso');
    await aguardarAnuncio();
    expect(document.activeElement).toBe(botao);
    expect(regiao().closest('dialog')).toBe(raiz.querySelector('dialog'));
  });

  it('cancela o temporizador ao destruir antes de 100 ms', () => {
    mostrar('aviso');
    fixture.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
