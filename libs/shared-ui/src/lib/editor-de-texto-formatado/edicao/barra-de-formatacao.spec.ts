import { TestBed } from '@angular/core/testing';
import { BarraDeFormatacaoComponent } from './barra-de-formatacao';
import { SISTEMA_DO_COMPUTADOR, plataformaDoNavegador } from './sistema-do-computador';

function montar(sistema: string): HTMLElement {
  TestBed.configureTestingModule({
    providers: [{ provide: SISTEMA_DO_COMPUTADOR, useValue: sistema }],
  });
  const fixture = TestBed.createComponent(BarraDeFormatacaoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('barra de formatacao', () => {
  it.each([
    ['Linux', 'Ctrl+B', 'Control+B'],
    ['MacIntel', 'Cmd+B', 'Meta+B'],
  ])('mostra o atalho do sistema %s', (sistema, dica, aria) => {
    const botao = montar(sistema).querySelector('button[aria-label="Negrito"]');
    expect(botao?.getAttribute('data-tooltip')).toBe(`Negrito (${dica})`);
    expect(botao?.getAttribute('aria-keyshortcuts')).toBe(aria);
  });
  it('prefere a plataforma dos dados do navegador', () => {
    expect(plataformaDoNavegador({ platform: 'Linux', userAgentData: { platform: 'macOS' } })).toBe(
      'macOS',
    );
  });
  it('usa a plataforma legada quando não há dados', () => {
    expect(plataformaDoNavegador({ platform: 'MacIntel' })).toBe('MacIntel');
  });
});
