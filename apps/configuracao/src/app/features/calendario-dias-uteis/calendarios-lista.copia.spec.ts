import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { CalendariosListaComponent } from './calendarios-lista.component';
import { CALENDARIO_ANTERIOR, CALENDARIO_VIGENTE_SEM_COBERTURA } from './calendarios.testing';

function montar(gravando = false) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(CalendariosListaComponent);
  const entradas = {
    calendarios: [CALENDARIO_ANTERIOR, CALENDARIO_VIGENTE_SEM_COBERTURA],
    carregando: false,
    gravando,
    removendo: false,
    atualizando: false,
    andamento: null,
    erro: null,
    temAnterior: false,
    temProximo: false,
  };
  for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
  fixture.detectChanges();
  return fixture;
}

describe('cópia pela lista', () => {
  it('oferece uma ação identificada para cada calendário com seu destino', () => {
    const raiz = montar().nativeElement as HTMLElement;
    for (const calendario of [CALENDARIO_ANTERIOR, CALENDARIO_VIGENTE_SEM_COBERTURA]) {
      const link = raiz.querySelector<HTMLAnchorElement>(
        `a[aria-label="Criar calendário a partir de ${calendario.versaoDoCalendario}"]`,
      );
      expect(link?.getAttribute('href')).toBe(
        `/calendario-dias-uteis/novo?copiarDe=${calendario.id}`,
      );
      expect(link?.getAttribute('data-tooltip')).toBe('Criar a partir deste');
    }
  });

  it('impede as ações de cópia durante a gravação', () => {
    const raiz = montar(true).nativeElement as HTMLElement;
    const links = raiz.querySelectorAll<HTMLElement>(
      'a[aria-label^="Criar calendário a partir de"]',
    );
    expect(links.length).toBe(2);
    for (const link of links) expect(link.getAttribute('aria-disabled')).toBe('true');
    const alerta = raiz.querySelector<HTMLAnchorElement>('ui-alert a');
    expect(alerta?.getAttribute('aria-disabled')).toBe('true');
    const clique = new MouseEvent('click', { bubbles: true, cancelable: true });
    alerta?.dispatchEvent(clique);
    expect(clique.defaultPrevented).toBe(true);
  });

  it('oferece no alerta a cópia do calendário vigente sem cobertura', () => {
    const raiz = montar().nativeElement as HTMLElement;
    const link = raiz.querySelector<HTMLAnchorElement>('ui-alert a');
    expect(link?.textContent).toContain('Criar a partir do calendário vigente');
    expect(link?.getAttribute('href')).toBe(
      `/calendario-dias-uteis/novo?copiarDe=${CALENDARIO_VIGENTE_SEM_COBERTURA.id}`,
    );
  });
});
