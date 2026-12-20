import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GrupoDeOpcoesComponent } from './grupo-de-opcoes';

describe('ids de descrição do grupo de opções', () => {
  it.each([
    { valores: ['A'], recusas: [], esperado: null },
    { valores: [], recusas: [], esperado: 'grupo-erro' },
    { valores: ['A'], recusas: ['Recusa'], esperado: 'grupo-recusas' },
    { valores: [], recusas: ['Recusa'], esperado: 'grupo-erro grupo-recusas' },
  ])('associa as descrições: $esperado', ({ valores, recusas, esperado }) => {
    const fixture = TestBed.createComponent(GrupoDeOpcoesComponent);
    fixture.componentRef.setInput('entrada', { quando: null, valores });
    fixture.componentRef.setInput('posicao', 1);
    fixture.componentRef.setInput('dados', []);
    fixture.componentRef.setInput('nomeDoCampo', 'Campo');
    fixture.componentRef.setInput('idBase', 'grupo');
    fixture.componentRef.setInput('recusas', recusas);
    fixture.detectChanges();
    const grupo = (fixture.nativeElement as HTMLElement).querySelector('fieldset');
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBe(esperado);
  });
});
