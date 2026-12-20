import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LimiteDeDataComponent } from './limite-de-data';

describe('ids de descrição do limite de data', () => {
  it.each([
    { anos: 0, descricao: null, esperado: null },
    { anos: 0, descricao: '', esperado: null },
    { anos: 0, descricao: 'dica', esperado: 'dica' },
    { anos: 'inválido', descricao: null, esperado: 'limite-anos-erro' },
    { anos: 'inválido', descricao: 'dica', esperado: 'limite-anos-erro dica' },
  ])('associa as descrições dos anos: $esperado', ({ anos, descricao, esperado }) => {
    const fixture = TestBed.createComponent(LimiteDeDataComponent);
    fixture.componentRef.setInput('limite', null);
    fixture.componentRef.setInput('rotulo', 'Data mínima');
    fixture.componentRef.setInput('idBase', 'limite');
    fixture.componentRef.setInput('descricao', descricao);
    fixture.componentInstance.limiteChange.subscribe((valor) => {
      fixture.componentRef.setInput('limite', valor);
    });
    fixture.detectChanges();
    const selecao = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#limite-contado-de',
    );
    expect(selecao).not.toBeNull();
    if (!selecao) throw new Error('Seleção não encontrada');
    selecao.value = 'ENVIO';
    selecao.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const entrada = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#limite-anos',
    );
    expect(entrada).not.toBeNull();
    if (!entrada) throw new Error('Campo de anos não encontrado');
    entrada.value = String(anos);
    entrada.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('#limite-anos');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });
});
