import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FaixaDeDeferimentoComponent } from './faixa-de-deferimento.component';

describe('FaixaDeDeferimentoComponent', () => {
  let fixture: ComponentFixture<FaixaDeDeferimentoComponent>;
  beforeEach(() => {
    fixture = TestBed.createComponent(FaixaDeDeferimentoComponent);
    fixture.componentRef.setInput('idDoEstado', 'estado');
    const aviso = document.createElement('p');
    aviso.id = 'estado';
    fixture.nativeElement.appendChild(aviso);
    fixture.componentRef.setInput('quantidadeNaPagina', 0);
    fixture.componentRef.setInput('totalDoFiltro', null);
    fixture.componentRef.setInput('filtroPermiteTodas', false);
    fixture.componentRef.setInput('carregando', false);
    fixture.detectChanges();
  });
  it('explica a página vazia e orienta sobre o filtro', () => {
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('nenhuma-decisao-na-pagina');
    const emitir = vi.spyOn(fixture.componentInstance.deferirPagina, 'emit');
    botao.click();
    expect(emitir).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector(`#${botao.getAttribute('aria-describedby')}`).textContent,
    ).toContain('Nenhuma inscrição');
    expect(fixture.nativeElement.textContent).toContain('que a apuração recomenda deferir');
  });
  function conferirBotoesEmCarregamento(botoes: NodeListOf<HTMLButtonElement>): void {
    expect(botoes).toHaveLength(2);
    botoes.forEach((botao) => {
      expect(botao.hasAttribute('disabled')).toBe(false);
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe('estado');
      botao.click();
    });
  }
  it('impede as ações durante o carregamento e informa o estado', () => {
    fixture.componentRef.setInput('totalDoFiltro', 2);
    fixture.componentRef.setInput('filtroPermiteTodas', true);
    fixture.componentRef.setInput('carregando', true);
    fixture.detectChanges();
    const pagina = vi.spyOn(fixture.componentInstance.deferirPagina, 'emit');
    const todas = vi.spyOn(fixture.componentInstance.deferirTodas, 'emit');
    const botoes = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(fixture.nativeElement.querySelector('#estado')).not.toBeNull();
    conferirBotoesEmCarregamento(botoes);
    expect(pagina).not.toHaveBeenCalled();
    expect(todas).not.toHaveBeenCalled();
  });
  it.each([null, 0])('orienta quando o total é %s', (total) => {
    fixture.componentRef.setInput('filtroPermiteTodas', true);
    fixture.componentRef.setInput('totalDoFiltro', total);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('button').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('que a apuração recomenda deferir');
  });
  it.each([
    [1, '1 inscrição'],
    [1234, '1.234 inscrições'],
  ])('oferece o total %s e emite ações', (total, texto) => {
    fixture.componentRef.setInput('quantidadeNaPagina', 1);
    fixture.componentRef.setInput('totalDoFiltro', total);
    fixture.componentRef.setInput('filtroPermiteTodas', true);
    fixture.detectChanges();
    const pagina = vi.spyOn(fixture.componentInstance.deferirPagina, 'emit');
    const todas = vi.spyOn(fixture.componentInstance.deferirTodas, 'emit');
    const botoes = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(botoes[1].textContent).toContain(texto);
    botoes.forEach((botao) => {
      expect(botao.hasAttribute('aria-disabled')).toBe(false);
      expect(botao.hasAttribute('aria-describedby')).toBe(false);
    });
    botoes[0].click();
    botoes[1].click();
    expect(pagina).toHaveBeenCalled();
    expect(todas).toHaveBeenCalled();
    fixture.componentRef.setInput('carregando', true);
    fixture.detectChanges();
    expect(botoes[0].getAttribute('aria-disabled')).toBe('true');
    expect(botoes[1].getAttribute('aria-disabled')).toBe('true');
  });
});
