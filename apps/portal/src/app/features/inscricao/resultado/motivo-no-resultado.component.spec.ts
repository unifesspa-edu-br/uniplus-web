import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MotivoNoResultadoComponent } from './motivo-no-resultado.component';

describe('motivo no resultado', () => {
  it('mostra motivo, itens e parecer com o nome informado para a lista', () => {
    const tela = TestBed.createComponent(MotivoNoResultadoComponent);
    tela.componentRef.setInput('motivo', 'Documento ausente');
    tela.componentRef.setInput('itens', ['3.1', '3.2']);
    tela.componentRef.setInput('parecer', 'Primeiro\nSegundo');
    tela.componentRef.setInput('tituloDosItens', 'Itens do edital descumpridos');
    tela.componentRef.setInput('nomeDaLista', 'Itens do edital descumpridos');
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Motivo: Documento ausente');
    expect(elemento.querySelector('ul[aria-label="Itens do edital descumpridos"]')).not.toBeNull();
    expect(elemento.querySelectorAll('li')).toHaveLength(2);
    expect(elemento.querySelector('.whitespace-pre-line')?.textContent).toBe('Primeiro\nSegundo');
  });

  it('mostra os itens da habilitação sem nome adicional na lista', () => {
    const tela = TestBed.createComponent(MotivoNoResultadoComponent);
    tela.componentRef.setInput('motivo', 'Não enviado');
    tela.componentRef.setInput('itens', ['3.1']);
    tela.componentRef.setInput('parecer', null);
    tela.componentRef.setInput('tituloDosItens', 'Itens do edital');
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Itens do edital');
    expect(elemento.querySelector('ul')?.hasAttribute('aria-label')).toBe(false);
    expect(elemento.querySelector('li')?.textContent).toBe('3.1');
  });

  it('omite itens e parecer ausentes', () => {
    const tela = TestBed.createComponent(MotivoNoResultadoComponent);
    tela.componentRef.setInput('motivo', 'Não enviado');
    tela.componentRef.setInput('itens', []);
    tela.componentRef.setInput('parecer', null);
    tela.componentRef.setInput('tituloDosItens', 'Itens do edital');
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Motivo: Não enviado');
    expect(elemento.querySelector('ul')).toBeNull();
    expect(elemento.textContent).not.toContain('Parecer');
  });
});
