import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { CampoDeDataEHoraComponent } from './campo-de-data-e-hora.component';

function montar(erro: string): ComponentFixture<CampoDeDataEHoraComponent> {
  const tela = TestBed.createComponent(CampoDeDataEHoraComponent);
  tela.componentRef.setInput('rotulo', 'Início');
  tela.componentRef.setInput('controle', new FormControl('', { nonNullable: true }));
  tela.componentRef.setInput('erro', erro);
  tela.detectChanges();
  return tela;
}

function descritoPorDoCampo(tela: ComponentFixture<CampoDeDataEHoraComponent>): string | null {
  const campo = (tela.nativeElement as HTMLElement).querySelector('input');
  expect(campo).not.toBeNull();
  return campo?.getAttribute('aria-describedby') ?? null;
}

describe('CampoDeDataEHoraComponent: ids que descrevem o campo', () => {
  it('cita só a ajuda quando não há erro', () => {
    const tela = montar('');
    const ajuda = (tela.nativeElement as HTMLElement).querySelector('.field__hint');
    expect(ajuda).not.toBeNull();
    expect(descritoPorDoCampo(tela)).toBe(ajuda?.id);
  });

  it('cita a ajuda e depois o erro quando há erro', () => {
    const tela = montar('Informe a data.');
    const ajuda = (tela.nativeElement as HTMLElement).querySelector('.field__hint');
    const erro = (tela.nativeElement as HTMLElement).querySelector('.field__error');
    expect(ajuda).not.toBeNull();
    expect(erro).not.toBeNull();
    expect(descritoPorDoCampo(tela)).toBe(`${ajuda?.id} ${erro?.id}`);
  });
});
