import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { OrdemDeOcupacaoComponent } from './ordem-de-ocupacao.component';

describe('OrdemDeOcupacaoComponent', () => {
  function montar(editavel = true) {
    const f = TestBed.createComponent(OrdemDeOcupacaoComponent);
    f.componentRef.setInput('ordem', ['AC', 'AC_PCD']);
    f.componentRef.setInput('rotulos', { AC: 'Ampla' });
    f.componentRef.setInput('editavel', editavel);
    f.detectChanges();
    return f;
  }

  it('mostra a ordem em texto na consulta', () => {
    const f = montar(false);
    expect(f.nativeElement.querySelector('ol').textContent).toContain('AC — Ampla');
    expect(f.nativeElement.querySelector('input')).toBeNull();
  });

  it('identifica as pontas e emite movimento pelo botão disponível', () => {
    const f = montar();
    const receber = vi.fn();
    f.componentInstance.mover.subscribe(receber);
    const botoes: NodeListOf<HTMLButtonElement> = f.nativeElement.querySelectorAll('button');
    expect(botoes[0].getAttribute('aria-disabled')).toBe('true');
    expect(botoes[3].getAttribute('aria-disabled')).toBe('true');
    botoes[0].click();
    expect(receber).not.toHaveBeenCalled();
    botoes[2].focus();
    botoes[2].click();
    expect(receber).toHaveBeenCalledWith({ codigo: 'AC_PCD', sentido: 'subir' });
    expect(document.activeElement).toBe(botoes[2]);
  });

  it('informa a posição no nome do botão', () => {
    const f = montar();
    const botao: HTMLButtonElement = f.nativeElement.querySelectorAll('button')[2];
    expect(botao.getAttribute('aria-label')).toBe('Subir AC_PCD, posição 2 de 2');
  });

  it('confirma a posição válida e mostra a recusa junto à linha', () => {
    const f = montar();
    const receber = vi.fn();
    f.componentInstance.posicionar.subscribe(receber);
    f.componentRef.setInput('recusas', { 1: 'Posição recusada.' });
    f.detectChanges();
    const campo: HTMLInputElement = f.nativeElement.querySelectorAll('input')[1];
    campo.value = '1';
    campo.dispatchEvent(new Event('change'));
    expect(receber).toHaveBeenCalledWith({ codigo: 'AC_PCD', posicao: 1 });
    expect(f.nativeElement.textContent).toContain('Posição recusada.');
    expect(campo.getAttribute('max')).toBe('2');
  });

  it('não confirma uma posição fora dos limites', () => {
    const f = montar();
    const receber = vi.fn();
    f.componentInstance.posicionar.subscribe(receber);
    const campo: HTMLInputElement = f.nativeElement.querySelector('input');
    campo.value = '3';
    campo.dispatchEvent(new Event('blur'));
    expect(receber).not.toHaveBeenCalled();
  });
});
