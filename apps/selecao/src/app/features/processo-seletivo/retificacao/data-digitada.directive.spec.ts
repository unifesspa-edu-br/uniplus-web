import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { describe, expect, it, vi } from 'vitest';
import { DataDigitadaDirective, type DataDigitada } from './data-digitada.directive';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, DataDigitadaDirective],
  template: '<input type="date" selDataDigitada [formControl]="data" />',
})
class CampoDeData {
  readonly data = new FormControl<DataDigitada>(
    { texto: '', incompleta: false },
    { nonNullable: true },
  );
}

function montar() {
  const fixture = TestBed.createComponent(CampoDeData);
  fixture.detectChanges();
  const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
  return { fixture, campo, controle: fixture.componentInstance.data };
}

function informarEntradaIncompleta(campo: HTMLInputElement): void {
  campo.value = '';
  Object.defineProperty(campo, 'validity', { value: { badInput: true }, configurable: true });
}

describe('DataDigitadaDirective', () => {
  it('preserva o texto completo quando input chega vazio com data incompleta', () => {
    const { campo, controle } = montar();
    controle.setValue({ texto: '2027-01-15', incompleta: false });
    informarEntradaIncompleta(campo);
    campo.dispatchEvent(new Event('input'));
    expect(controle.value).toEqual({ texto: '2027-01-15', incompleta: true });
  });

  it('detecta data incompleta na tecla sem marcar o campo como visitado', () => {
    const { campo, controle } = montar();
    informarEntradaIncompleta(campo);
    campo.dispatchEvent(new Event('keyup'));
    expect(controle.value).toEqual({ texto: '', incompleta: true });
    expect(controle.touched).toBe(false);
  });

  it('detecta data incompleta ao sair do campo vazio sem evento input', () => {
    const { campo, controle } = montar();
    informarEntradaIncompleta(campo);
    campo.dispatchEvent(new Event('blur'));
    expect(controle.value).toEqual({ texto: '', incompleta: true });
    expect(controle.touched).toBe(true);
  });

  it('preserva a digitação incompleta quando o modelo é reescrito', () => {
    const { campo, controle } = montar();
    informarEntradaIncompleta(campo);
    campo.dispatchEvent(new Event('input'));
    const escrita = vi.spyOn(campo, 'value', 'set');
    controle.setValue({ texto: '', incompleta: true });
    expect(escrita).not.toHaveBeenCalled();
  });

  it('escreve o valor vazio ao descartar uma data incompleta', () => {
    const { campo, controle } = montar();
    informarEntradaIncompleta(campo);
    campo.dispatchEvent(new Event('input'));
    const escrita = vi.spyOn(campo, 'value', 'set');
    controle.reset();
    expect(escrita).toHaveBeenCalledWith('');
    expect(controle.value).toEqual({ texto: '', incompleta: false });
  });

  it('sincroniza datas completas e o estado desabilitado', () => {
    const { campo, controle } = montar();
    campo.value = '2027-01-16';
    campo.dispatchEvent(new Event('input'));
    expect(controle.value).toEqual({ texto: '2027-01-16', incompleta: false });
    controle.disable();
    expect(campo.disabled).toBe(true);
    controle.enable();
    expect(campo.disabled).toBe(false);
  });
});
