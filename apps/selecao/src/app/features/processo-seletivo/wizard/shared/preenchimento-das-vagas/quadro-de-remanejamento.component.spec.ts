import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import { describe, expect, it } from 'vitest';
import { QuadroDeRemanejamentoComponent } from './quadro-de-remanejamento.component';

describe('QuadroDeRemanejamentoComponent', () => {
  function montar() {
    TestBed.configureTestingModule({
      providers: [{ provide: AppConfigService, useValue: { config: () => ({}) } }],
    });
    return TestBed.createComponent(QuadroDeRemanejamentoComponent);
  }

  it('mostra destinos ordenados e identifica a ausência de destino', () => {
    const f = montar();
    f.componentRef.setInput('linhas', [
      { modalidadeCodigo: 'A', destinos: ['B', 'C'] },
      { modalidadeCodigo: 'B', destinos: [] },
    ]);
    f.componentRef.setInput('rotulos', { A: 'Ampla' });
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('caption')?.textContent).toContain('Quadro de remanejamento');
    expect(el.querySelector('th[scope="row"]')?.textContent).toContain('A — Ampla');
    expect(Array.from(el.querySelectorAll('ol li')).map((li) => li.textContent?.trim())).toEqual([
      'B',
      'C',
    ]);
    expect(el.textContent).toContain('Sem destino');
  });

  it('abre o cadastro em outra aba com identificador codificado', () => {
    const f = montar();
    f.componentRef.setInput('definidoNoCadastro', true);
    f.componentRef.setInput('ligacoes', [{ modalidadeCodigo: 'A', id: 'a/b' }]);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    const link = el.querySelector('a');
    expect(el.querySelector('table')).toBeNull();
    expect(link?.getAttribute('href')).toBe('/configuracao/modalidades/a%2Fb');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener');
    expect(link?.textContent).toContain('Abrir o cadastro da modalidade A (abre em nova aba)');
  });
});
