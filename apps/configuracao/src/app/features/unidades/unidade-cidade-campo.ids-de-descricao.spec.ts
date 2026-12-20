import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UnidadeCidadeCampoComponent } from './unidade-cidade-campo.component';

describe('descrição da cidade', () => {
  it.each([
    { erro: null, esperado: 'cfg-unidade-cidade-hint' },
    { erro: 'Cidade inválida', esperado: 'cfg-unidade-cidade-hint cfg-unidade-cidade-erro' },
  ])('associa a descrição com erro $erro', ({ erro, esperado }) => {
    const fixture = TestBed.createComponent(UnidadeCidadeCampoComponent);
    fixture.componentRef.setInput('selecionada', {
      codigoIbge: '1501402',
      nome: 'Belém',
      uf: 'PA',
    });
    fixture.componentRef.setInput('erroDoSalvamento', erro);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('#cfg-unidade-cidade-busca');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });
});
