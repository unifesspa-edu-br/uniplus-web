import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FalhaDaApiComponent } from './falha-da-api.component';

const problema = {
  type: 'https://exemplo.org/erros/problema',
  code: 'problema',
  title: 'Não foi possível continuar',
  detail: 'Confira os dados.',
  status: 400,
  traceId: '',
};

@Component({
  standalone: true,
  imports: [FalhaDaApiComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sel-falha-da-api [problema]="problema"
    ><a href="/processo">Ver o processo</a></sel-falha-da-api
  >`,
})
class TelaDeTesteComponent {
  readonly problema = problema;
}

describe('FalhaDaApiComponent', () => {
  it('mostra título, detalhe, código e link quando não há causas', () => {
    const fixture = TestBed.createComponent(FalhaDaApiComponent);
    fixture.componentRef.setInput('problema', problema);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain(problema.title);
    expect(tela.textContent).toContain(problema.detail);
    expect(tela.textContent).toContain(problema.code);
    expect(tela.querySelector('a')?.getAttribute('href')).toBe(problema.type);
    expect(tela.querySelector('a')?.getAttribute('target')).toBe('_blank');
    expect(tela.querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(tela.querySelector('a .sr-only')?.textContent).toBe(', abre em nova aba');
    expect(tela.querySelector('ul')).toBeNull();
    expect(tela.querySelector('[role="alert"]')).toBeNull();
  });

  it('permite quebrar textos longos sem espaços', () => {
    const fixture = TestBed.createComponent(FalhaDaApiComponent);
    const longo = 'uniplus.' + 'x'.repeat(100);
    fixture.componentRef.setInput('problema', { ...problema, code: longo });
    fixture.detectChanges();
    const paragrafos = (fixture.nativeElement as HTMLElement).querySelectorAll(':scope > p');
    expect(paragrafos[2]?.textContent).toBe(`Código: ${longo}`);
    expect(Array.from(paragrafos, (p) => p.classList.contains('quebra-palavra-longa'))).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('mostra o conteúdo projetado ao final', () => {
    const fixture = TestBed.createComponent(TelaDeTesteComponent);
    fixture.detectChanges();
    const componente = fixture.nativeElement.querySelector('sel-falha-da-api') as HTMLElement;
    expect(componente.lastElementChild?.textContent).toBe('Ver o processo');
    expect(componente.lastElementChild?.getAttribute('href')).toBe('/processo');
  });
});
