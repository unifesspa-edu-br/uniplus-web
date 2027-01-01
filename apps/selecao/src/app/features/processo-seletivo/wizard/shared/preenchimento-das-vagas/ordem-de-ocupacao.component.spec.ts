import { TestBed } from '@angular/core/testing';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { OrdemDeOcupacaoComponent } from './ordem-de-ocupacao.component';

describe('OrdemDeOcupacaoComponent', () => {
  it('mostra a ordem e os nomes sem controles de edição', () => {
    const f = TestBed.createComponent(OrdemDeOcupacaoComponent);
    f.componentRef.setInput('ordem', ['AC', 'AC_PCD']);
    f.componentRef.setInput('rotulos', { AC: 'Ampla' });
    f.detectChanges();
    expect(f.nativeElement.querySelector('ol').textContent).toContain('AC — Ampla');
    expect(f.nativeElement.querySelector('input, button')).toBeNull();
  });

  it('numera as modalidades com a lista numerada do sistema, sem mudar o papel dela', () => {
    const f = TestBed.createComponent(OrdemDeOcupacaoComponent);
    f.componentRef.setInput('ordem', ['AC', 'AC_PCD']);
    f.detectChanges();
    const lista = (f.nativeElement as HTMLElement).querySelector('ol');
    expect(lista?.classList).toContain('u-list');
    expect(lista?.classList).toContain('u-list--ordered');
    expect(lista?.hasAttribute('role')).toBe(false);
    expect([...(lista?.children ?? [])].map(({ tagName }) => tagName)).toEqual(['LI', 'LI']);
  });

  it('mantém o foco e a recusa no item quando a modalidade da posição muda', () => {
    const aviso = vi.spyOn(console, 'warn');
    onTestFinished(() => aviso.mockRestore());
    const f = TestBed.createComponent(OrdemDeOcupacaoComponent);
    f.componentRef.setInput('ordem', ['ANTIGA', 'B']);
    f.componentRef.setInput('detalhesDasRecusas', {
      0: [{ codigo: 'codigo.de-teste', mensagem: 'Recusa da posição.', pagina: null }],
    });
    f.detectChanges();
    const [item, outro] = Array.from<HTMLLIElement>(f.nativeElement.querySelectorAll('li'));
    item.focus();

    f.componentRef.setInput('ordem', ['A', 'B']);
    f.detectChanges();

    expect(document.activeElement).toBe(item);
    expect(item.textContent).toContain('A');
    expect(item.textContent).not.toContain('ANTIGA');
    expect(item.textContent).toContain('Recusa da posição.');
    expect(outro.textContent).not.toContain('Recusa da posição.');
    expect(aviso).not.toHaveBeenCalledWith(expect.stringContaining('NG0956'));
  });
});
