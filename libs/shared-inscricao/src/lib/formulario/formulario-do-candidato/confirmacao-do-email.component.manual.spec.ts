import { describe, expect, it } from 'vitest';
import { montar } from './confirmacao-do-email.component.testing';

describe('confirmação do endereço', () => {
  it('não mostra o manual quando recebe null', () => {
    const fixture = montar();
    fixture.componentRef.setInput('manual', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h3')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('button')).toHaveLength(2);
  });

  it('não mostra manual sem blocos', () => {
    const fixture = montar();
    fixture.componentRef.setInput('manual', { titulo: 'Ajuda', blocos: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Ajuda');
  });

  it('abre o manual com títulos', () => {
    const fixture = montar();
    fixture.componentRef.setInput('manual', {
      titulo: 'Ajuda',
      blocos: [
        { subtitulo: 'Passos', paragrafos: ['Leia.'], lista: { numerada: true, itens: ['Abra.'] } },
        { subtitulo: 'Dicas', paragrafos: [], lista: { numerada: false, itens: ['Confira.'] } },
      ],
    });
    fixture.detectChanges();
    const botao: HTMLButtonElement = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ).find((elemento) =>
      (elemento as HTMLButtonElement).textContent?.includes('Ajuda'),
    ) as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    expect(botao.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('h3').textContent).toBe('Ajuda');
    expect(fixture.nativeElement.querySelector('h4').textContent).toBe('Passos');
  });

  it('mostra o parágrafo sem subtítulo logo após o título', () => {
    const fixture = montar();
    fixture.componentRef.setInput('manual', {
      titulo: 'Ajuda',
      blocos: [{ paragrafos: ['Leia primeiro.'] }],
    });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button:last-of-type').click();
    fixture.detectChanges();
    const titulo: HTMLElement = fixture.nativeElement.querySelector('h3');
    expect(titulo.nextElementSibling?.tagName).toBe('P');
    expect(titulo.nextElementSibling?.textContent).toBe('Leia primeiro.');
    expect(fixture.nativeElement.querySelector('h4')).toBeNull();
  });

  it('apresenta as listas numeradas e não numeradas do manual', () => {
    const fixture = montar();
    fixture.componentRef.setInput('manual', {
      titulo: 'Ajuda',
      blocos: [
        { subtitulo: 'Passos', paragrafos: [], lista: { numerada: true, itens: ['Abra.'] } },
        { subtitulo: 'Dicas', paragrafos: [], lista: { numerada: false, itens: ['Confira.'] } },
      ],
    });
    fixture.detectChanges();
    const botao: HTMLButtonElement = fixture.nativeElement.querySelector('button:last-of-type');
    botao.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('ol li').textContent).toBe('Abra.');
    expect(fixture.nativeElement.querySelector('ul li').textContent).toBe('Confira.');
  });

  it('fecha o manual no próprio lugar', () => {
    const fixture = montar();
    fixture.componentRef.setInput('manual', {
      titulo: 'Ajuda',
      blocos: [{ subtitulo: 'Passos', paragrafos: ['Leia.'] }],
    });
    fixture.detectChanges();
    const botao: HTMLButtonElement = fixture.nativeElement.querySelector('button:last-of-type');
    botao.click();
    fixture.detectChanges();
    botao.click();
    fixture.detectChanges();
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('h3')).toBeNull();
  });
});
